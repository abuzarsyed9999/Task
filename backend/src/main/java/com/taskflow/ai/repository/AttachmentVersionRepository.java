package com.taskflow.ai.repository;

import com.taskflow.ai.entity.AttachmentVersion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AttachmentVersionRepository extends JpaRepository<AttachmentVersion, Long> {
    List<AttachmentVersion> findByAttachmentIdOrderByVersionNumberDesc(Long attachmentId);
}
