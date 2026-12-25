package com.taskflow.ai.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import com.taskflow.ai.dto.AttachmentDto;
import com.taskflow.ai.dto.FileUploadResponse;
import com.taskflow.ai.entity.*;
import com.taskflow.ai.exception.ResourceNotFoundException;
import com.taskflow.ai.repository.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@Slf4j
public class FileUploadServiceImpl implements FileUploadService {

    private final Cloudinary cloudinary;
    private final AttachmentRepository attachmentRepository;
    private final AttachmentVersionRepository attachmentVersionRepository;
    private final TaskRepository taskRepository;
    private final UserRepository userRepository;

    public FileUploadServiceImpl(Cloudinary cloudinary,
                                 AttachmentRepository attachmentRepository,
                                 AttachmentVersionRepository attachmentVersionRepository,
                                 TaskRepository taskRepository,
                                 UserRepository userRepository) {
        this.cloudinary = cloudinary;
        this.attachmentRepository = attachmentRepository;
        this.attachmentVersionRepository = attachmentVersionRepository;
        this.taskRepository = taskRepository;
        this.userRepository = userRepository;
    }

    @Override
    public FileUploadResponse uploadFile(MultipartFile file) {
        if (file.isEmpty()) {
            throw new IllegalArgumentException("Cannot upload an empty file");
        }

        try {
            log.info("Uploading file '{}' to Cloudinary...", file.getOriginalFilename());
            Map<?, ?> uploadResult = cloudinary.uploader().upload(file.getBytes(), 
                    ObjectUtils.asMap("resource_type", "auto"));

            String secureUrl = (String) uploadResult.get("secure_url");
            String publicId = (String) uploadResult.get("public_id");

            log.info("Successfully uploaded file. URL: {}, PublicId: {}", secureUrl, publicId);

            return FileUploadResponse.builder()
                    .fileUrl(secureUrl)
                    .cloudinaryPublicId(publicId)
                    .fileName(file.getOriginalFilename())
                    .fileType(file.getContentType())
                    .fileSize(file.getSize())
                    .build();

        } catch (IOException e) {
            log.error("Cloudinary file upload failed: {}", e.getMessage());
            throw new RuntimeException("File upload to Cloudinary failed", e);
        }
    }

    @Override
    @Transactional
    public AttachmentDto saveAttachment(Long taskId, Long userId, FileUploadResponse uploadResponse) {
        Task task = taskRepository.findById(taskId)
                .orElseThrow(() -> new ResourceNotFoundException("Task not found"));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Attachment attachment = Attachment.builder()
                .fileName(uploadResponse.getFileName())
                .fileUrl(uploadResponse.getFileUrl())
                .fileType(uploadResponse.getFileType())
                .fileSize(uploadResponse.getFileSize())
                .cloudinaryPublicId(uploadResponse.getCloudinaryPublicId())
                .task(task)
                .uploadedBy(user)
                .versions(new ArrayList<>())
                .build();

        Attachment saved = attachmentRepository.save(attachment);

        // Save as version 1 in version history
        AttachmentVersion version = AttachmentVersion.builder()
                .attachment(saved)
                .fileUrl(saved.getFileUrl())
                .cloudinaryPublicId(saved.getCloudinaryPublicId())
                .versionNumber(1)
                .uploadedBy(user)
                .build();

        attachmentVersionRepository.save(version);
        saved.getVersions().add(version);

        return mapToDto(saved);
    }

    @Override
    @Transactional
    public AttachmentDto uploadNewVersion(Long attachmentId, Long userId, MultipartFile file) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Attachment not found"));

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        // 1. Upload new file to Cloudinary
        FileUploadResponse response = uploadFile(file);

        // 2. Compute new version number
        int nextVersionNumber = attachment.getVersions().size() + 1;

        // 3. Update main Attachment record with latest file info
        attachment.setFileUrl(response.getFileUrl());
        attachment.setCloudinaryPublicId(response.getCloudinaryPublicId());
        attachment.setFileSize(response.getFileSize());
        attachment.setFileName(response.getFileName());
        attachment.setFileType(response.getFileType());

        // 4. Create new version history record
        AttachmentVersion newVersion = AttachmentVersion.builder()
                .attachment(attachment)
                .fileUrl(response.getFileUrl())
                .cloudinaryPublicId(response.getCloudinaryPublicId())
                .versionNumber(nextVersionNumber)
                .uploadedBy(user)
                .build();

        attachmentVersionRepository.save(newVersion);
        attachment.getVersions().add(newVersion);
        attachmentRepository.save(attachment);

        return mapToDto(attachment);
    }

    @Override
    public String generatePreviewUrl(Long attachmentId, String transformOptions) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Attachment not found"));

        String publicId = attachment.getCloudinaryPublicId();
        if (publicId == null || publicId.isEmpty()) {
            return attachment.getFileUrl();
        }

        try {
            if (attachment.getFileType() != null && attachment.getFileType().contains("image")) {
                // If it is an image, we can return a thumbnail or optimized width
                return cloudinary.url()
                        .transformation(new com.cloudinary.Transformation().width(600).height(400).crop("limit"))
                        .generate(publicId);
            }
        } catch (Exception e) {
            log.warn("Failed to generate Cloudinary preview URL, using standard URL: {}", e.getMessage());
        }

        return attachment.getFileUrl();
    }

    @Override
    @Transactional
    public void deleteAttachment(Long attachmentId) {
        Attachment attachment = attachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Attachment not found"));

        // Delete all versions from Cloudinary and database
        for (AttachmentVersion v : attachment.getVersions()) {
            deleteFromCloudinary(v.getCloudinaryPublicId(), attachment.getFileType());
        }

        // Delete main attachment publicId if different or present
        deleteFromCloudinary(attachment.getCloudinaryPublicId(), attachment.getFileType());

        attachmentRepository.delete(attachment);
    }

    private void deleteFromCloudinary(String publicId, String fileType) {
        if (publicId == null || publicId.isEmpty()) return;

        try {
            String resourceType = "image";
            if (fileType != null && !fileType.contains("image")) {
                resourceType = "raw"; // Standard fallback for PDFs/Documents in Cloudinary
            }
            log.info("Deleting public_id '{}' with resourceType '{}' from Cloudinary...", publicId, resourceType);
            cloudinary.uploader().destroy(publicId, ObjectUtils.asMap("resource_type", resourceType));
        } catch (Exception e) {
            log.error("Failed to delete file from Cloudinary (publicId: {}): {}", publicId, e.getMessage());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttachmentDto> getTaskAttachments(Long taskId) {
        return attachmentRepository.findByTaskId(taskId).stream()
                .map(this::mapToDto)
                .toList();
    }

    private AttachmentDto mapToDto(Attachment attachment) {
        return AttachmentDto.builder()
                .id(attachment.getId())
                .fileName(attachment.getFileName())
                .fileUrl(attachment.getFileUrl())
                .fileType(attachment.getFileType())
                .fileSize(attachment.getFileSize())
                .taskId(attachment.getTask().getId())
                .uploadedById(attachment.getUploadedBy().getId())
                .uploadedByName(attachment.getUploadedBy().getFirstName() + " " + attachment.getUploadedBy().getLastName())
                .createdAt(attachment.getCreatedAt())
                .build();
    }
}
