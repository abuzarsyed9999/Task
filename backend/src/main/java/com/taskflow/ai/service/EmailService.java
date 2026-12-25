package com.taskflow.ai.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:dev_user}")
    private String fromEmail;

    @Value("${taskflow.app-url:http://localhost:3000}")
    private String appUrl;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendVerificationEmail(String toEmail, String token) {
        String verificationUrl = appUrl + "/verify-email?token=" + token;
        String subject = "Verify your TaskFlow AI Account";
        String message = "Welcome to TaskFlow AI! Please click the link below to verify your email address:\n\n"
                + verificationUrl + "\n\nThis link will expire in 24 hours.";

        sendEmail(toEmail, subject, message);
    }

    public void sendPasswordResetEmail(String toEmail, String token) {
        String resetUrl = appUrl + "/reset-password?token=" + token;
        String subject = "TaskFlow AI - Password Reset Request";
        String message = "We received a request to reset your password. Click the link below to reset it:\n\n"
                + resetUrl + "\n\nIf you did not request a password reset, please ignore this email.";

        sendEmail(toEmail, subject, message);
    }

    private void sendEmail(String toEmail, String subject, String body) {
        try {
            SimpleMailMessage mailMessage = new SimpleMailMessage();
            mailMessage.setFrom(fromEmail);
            mailMessage.setTo(toEmail);
            mailMessage.setSubject(subject);
            mailMessage.setText(body);
            mailSender.send(mailMessage);
            log.info("Email successfully sent to {}", toEmail);
        } catch (Exception e) {
            log.error("Failed to send email to {}. Error: {}", toEmail, e.getMessage());
            log.info("[FALLBACK] Dynamic Link would be: \nSubject: {}\nBody: \n{}", subject, body);
        }
    }
}
