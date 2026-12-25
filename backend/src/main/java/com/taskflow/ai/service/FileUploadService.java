package com.taskflow.ai.service;

import com.taskflow.ai.dto.AttachmentDto;
import com.taskflow.ai.dto.FileUploadResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface FileUploadService {

    FileUploadResponse uploadFile(MultipartFile file);

    AttachmentDto saveAttachment(Long taskId, Long userId, FileUploadResponse uploadResponse);

    AttachmentDto uploadNewVersion(Long attachmentId, Long userId, MultipartFile file);

    String generatePreviewUrl(Long attachmentId, String transformOptions);

    void deleteAttachment(Long attachmentId);

    List<AttachmentDto> getTaskAttachments(Long taskId);
}
