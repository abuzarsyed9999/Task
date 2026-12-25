package com.taskflow.ai.controller;

import com.taskflow.ai.dto.AttachmentDto;
import com.taskflow.ai.dto.FileUploadResponse;
import com.taskflow.ai.entity.User;
import com.taskflow.ai.service.AuthService;
import com.taskflow.ai.service.FileUploadService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
@Tag(name = "File Attachments", description = "Endpoints for uploading assets or documents to cloud storage, adding files to specific tasks, versioning attachments, and generating secure preview links.")
public class FileController {

    private final FileUploadService fileUploadService;
    private final AuthService authService;

    @PostMapping("/upload")
    @Operation(summary = "Direct raw file upload", description = "Uploads a raw multipart file directly to cloud storage and returns its secure URL path.")
    @ApiResponse(responseCode = "200", description = "Successfully uploaded file")
    @ApiResponse(responseCode = "400", description = "Bad Request or empty file")
    public ResponseEntity<FileUploadResponse> uploadFile(@RequestParam("file") MultipartFile file) {
        FileUploadResponse response = fileUploadService.uploadFile(file);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/task/{taskId}/attachment")
    @Operation(summary = "Attach file to task", description = "Uploads a multipart file and links it as a persistent attachment record belonging to the specified task ID.")
    @ApiResponse(responseCode = "200", description = "File attached successfully")
    @ApiResponse(responseCode = "404", description = "Task not found")
    public ResponseEntity<AttachmentDto> addAttachment(
            @PathVariable Long taskId,
            @RequestParam("file") MultipartFile file) {
        User user = authService.getCurrentUserProfile();
        FileUploadResponse uploadResponse = fileUploadService.uploadFile(file);
        AttachmentDto dto = fileUploadService.saveAttachment(taskId, user.getId(), uploadResponse);
        return ResponseEntity.ok(dto);
    }

    @PostMapping("/attachment/{attachmentId}/new-version")
    @Operation(summary = "Upload newer attachment version", description = "Replaces or updates a specific task attachment with a new binary version, tracking revision history.")
    @ApiResponse(responseCode = "200", description = "Successfully uploaded new version")
    @ApiResponse(responseCode = "404", description = "Original attachment record not found")
    public ResponseEntity<AttachmentDto> uploadNewVersion(
            @PathVariable Long attachmentId,
            @RequestParam("file") MultipartFile file) {
        User user = authService.getCurrentUserProfile();
        AttachmentDto dto = fileUploadService.uploadNewVersion(attachmentId, user.getId(), file);
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/preview/{attachmentId}")
    @Operation(summary = "Generate responsive asset preview link", description = "Assembles and returns a secure Cloudinary or cloud gateway URL with optional resizing transform parameters.")
    @ApiResponse(responseCode = "200", description = "Successfully generated preview link")
    public ResponseEntity<String> generatePreviewUrl(
            @PathVariable Long attachmentId,
            @RequestParam(required = false, defaultValue = "") String transformOptions) {
        String previewUrl = fileUploadService.generatePreviewUrl(attachmentId, transformOptions);
        return ResponseEntity.ok(previewUrl);
    }

    @DeleteMapping("/{attachmentId}")
    @Operation(summary = "Delete file attachment", description = "Unlinks and deletes a specific attachment record and removes its underlying blob from cloud storage.")
    @ApiResponse(responseCode = "200", description = "Attachment deleted successfully")
    public ResponseEntity<Void> deleteAttachment(@PathVariable Long attachmentId) {
        fileUploadService.deleteAttachment(attachmentId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/task/{taskId}")
    @Operation(summary = "List attachments on task", description = "Retrieves all attachment file metadata linked to the specified task ID.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved attachments list")
    public ResponseEntity<List<AttachmentDto>> getTaskAttachments(@PathVariable Long taskId) {
        List<AttachmentDto> attachments = fileUploadService.getTaskAttachments(taskId);
        return ResponseEntity.ok(attachments);
    }
}
