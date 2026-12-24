package com.fittrack.lunch.service;

import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.lunch.dto.LunchDtos.NotificationListResponse;
import com.fittrack.lunch.entity.LunchNotification;
import com.fittrack.lunch.mapper.LunchMapper;
import com.fittrack.lunch.repository.LunchNotificationRepository;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import com.fittrack.common.dto.PageResponse;
import com.fittrack.lunch.dto.LunchDtos.NotificationResponse;
import com.fittrack.auth.service.ApplicationMailService;
import com.fittrack.lunch.entity.LunchMenu;
import com.fittrack.notification.email.NotificationEmailEvent;
import com.fittrack.notification.push.PushNotificationEvent;

import java.time.format.DateTimeFormatter;
import java.text.NumberFormat;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class LunchNotificationService {

    private final LunchNotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final LunchMapper mapper;
    private final ApplicationMailService mailService;
    private final ApplicationEventPublisher events;

    @Transactional(readOnly = true)
    public NotificationListResponse getMine(User user) {
        return new NotificationListResponse(
                notificationRepository.countByRecipientAndReadAtIsNull(user),
                notificationRepository.findTop50ByRecipientOrderByCreatedAtDesc(user)
                        .stream()
                        .map(mapper::toNotificationResponse)
                        .toList()
        );
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> getMinePage(User user, int page, int size) {
        return PageResponse.from(notificationRepository.findByRecipientOrderByCreatedAtDesc(
                user,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100))
        ).map(mapper::toNotificationResponse));
    }

    @Transactional
    public void markRead(User user, String id) {
        LunchNotification notification = notificationRepository.findByIdAndRecipient(id, user)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông báo"));
        if (notification.getReadAt() == null) {
            notification.setReadAt(LocalDateTime.now());
        }
    }

    @Transactional
    public void markAllRead(User user) {
        notificationRepository.markAllRead(user, LocalDateTime.now());
    }

    @Transactional
    public void notifyAdmins(
            String type,
            String title,
            String message,
            String referenceType,
            String referenceId
    ) {
        userRepository.findByRoleIgnoreCase("ADMIN").stream()
                .filter(admin -> Boolean.TRUE.equals(admin.getActive()))
                .forEach(admin -> create(admin, type, title, message, referenceType, referenceId));
    }

    @Transactional
    public void notifyUser(
            User user,
            String type,
            String title,
            String message,
            String referenceType,
            String referenceId
    ) {
        create(user, type, title, message, referenceType, referenceId);
    }

    @Transactional
    public boolean notifyUserOnce(
            User user,
            String type,
            String title,
            String message,
            String referenceType,
            String referenceId,
            String deduplicationKey
    ) {
        if (notificationRepository.existsByDeduplicationKey(deduplicationKey)) {
            return false;
        }
        create(user, type, title, message, referenceType, referenceId, deduplicationKey);
        return true;
    }

    @Transactional
    public ModuleAccessRequestResult requestFitnessAccess(User requester) {
        if (Boolean.TRUE.equals(requester.getFitnessEnabled())) {
            return new ModuleAccessRequestResult(0, false, true, true);
        }

        int created = 0;
        List<User> admins = userRepository.findByRoleIgnoreCase("ADMIN").stream()
                .filter(admin -> Boolean.TRUE.equals(admin.getActive()))
                .toList();
        if (admins.isEmpty()) {
            return new ModuleAccessRequestResult(0, false, false, false);
        }
        for (User admin : admins) {
            String deduplicationKey = "MODULE_ACCESS_REQUEST:FITNESS:"
                    + requester.getId() + ":" + LocalDate.now() + ":" + admin.getId();
            if (notificationRepository.existsByDeduplicationKey(deduplicationKey)) {
                continue;
            }
            create(
                    admin,
                    "MODULE_ACCESS_REQUEST",
                    "Yêu cầu mở module Rèn luyện",
                    requester.getFullName() + " (" + requester.getEmail()
                            + ") yêu cầu được cấp quyền module Rèn luyện.",
                    "USER_ACCESS_REQUEST",
                    requester.getId(),
                    deduplicationKey
            );
            created++;
        }
        return new ModuleAccessRequestResult(created, created == 0, false, true);
    }

    @Transactional
    public int broadcast(
            String title,
            String message,
            boolean sendToAll,
            List<String> recipientUserIds
    ) {
        List<User> recipients = sendToAll
                ? userRepository.findByActiveTrue()
                : userRepository.findByIdInAndActiveTrue(recipientUserIds);
        recipients.forEach(user -> create(
                user,
                "ADMIN_ANNOUNCEMENT",
                title,
                message,
                "ANNOUNCEMENT",
                null
        ));
        return recipients.size();
    }

    public DeliverySummary broadcastMenuAvailable(LunchMenu menu) {
        List<User> recipients = lunchMembers();
        String title = "Thực đơn trưa "
                + menu.getMenuDate().format(DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                + " đã mở";
        String message = "Menu " + menu.getVendorName()
                + " đã sẵn sàng. Giá "
                + NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN"))
                        .format(menu.getPrice())
                + "đ/phần, chốt lúc "
                + menu.getCutoffAt().format(DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy"))
                + ". Vào FitTrack để chọn món.";

        List<LunchNotification> notifications = recipients.stream()
                .map(user -> LunchNotification.builder()
                        .recipient(user)
                        .type("LUNCH_MENU_AVAILABLE")
                        .title(title)
                        .message(message)
                        .referenceType("LUNCH_MENU")
                        .referenceId(menu.getId())
                        .build())
                .toList();
        notificationRepository.saveAll(notifications);
        notifications.forEach(this::publishPush);

        String emailContent = message
                + "\n\nDanh sách món:\n"
                + menu.getRawMenuText();
        int eligible = 0;
        int sent = 0;
        int failed = 0;
        int skipped = 0;
        for (User recipient : recipients) {
            if (!Boolean.TRUE.equals(recipient.getEmailNotificationsEnabled())) {
                skipped++;
                continue;
            }
            eligible++;
            if (mailService.sendLunchMenuEmail(
                    recipient.getEmail(),
                    recipient.getFullName(),
                    title,
                    emailContent
            )) {
                sent++;
            } else {
                failed++;
            }
        }
        return new DeliverySummary(recipients.size(), eligible, sent, failed, skipped);
    }

    @Transactional
    public int broadcastMenuClosed(LunchMenu menu) {
        List<User> recipients = lunchMembers();
        String menuDate = menu.getMenuDate()
                .format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
        String title = "Đã chốt đặt cơm ngày " + menuDate;
        String message = "Menu " + menu.getVendorName()
                + " đã chốt nhận đơn. Quản trị viên đang tổng hợp danh sách gửi quán.";
        int created = 0;
        String keyPrefix = "LUNCH_MENU_CLOSED:" + menu.getId() + ":";
        Set<String> alreadySent = notificationRepository.findDeduplicationKeys(
                recipients.stream().map(recipient -> keyPrefix + recipient.getId()).toList());

        for (User recipient : recipients) {
            String deduplicationKey = keyPrefix + recipient.getId();
            if (!alreadySent.contains(deduplicationKey)) {
                create(
                        recipient,
                        "LUNCH_MENU_CLOSED",
                        title,
                        message,
                        "LUNCH_MENU",
                        menu.getId(),
                        deduplicationKey
                );
                created++;
            }
        }
        return created;
    }

    /** Lunch is granted per account, so menu news must not reach people who cannot open the module. */
    private List<User> lunchMembers() {
        return userRepository.findByActiveTrue().stream()
                .filter(user -> Boolean.TRUE.equals(user.getLunchEnabled()) || "ADMIN".equalsIgnoreCase(user.getRole()))
                .toList();
    }

    private void create(
            User recipient,
            String type,
            String title,
            String message,
            String referenceType,
            String referenceId
    ) {
        create(recipient, type, title, message, referenceType, referenceId, null);
    }

    private void create(
            User recipient,
            String type,
            String title,
            String message,
            String referenceType,
            String referenceId,
            String deduplicationKey
    ) {
        LunchNotification notification = LunchNotification.builder()
                .recipient(recipient)
                .type(type)
                .title(title)
                .message(message)
                .referenceType(referenceType)
                .referenceId(referenceId)
                .deduplicationKey(deduplicationKey)
                .build();
        notificationRepository.save(notification);
        publishPush(notification);
        if (Boolean.TRUE.equals(recipient.getEmailNotificationsEnabled())) {
            events.publishEvent(new NotificationEmailEvent(
                    recipient.getEmail(), recipient.getFullName(), title, message
            ));
        }
    }

    /** Delivered to subscribed browsers after commit; see PushNotificationListener. */
    private void publishPush(LunchNotification notification) {
        events.publishEvent(new PushNotificationEvent(
                notification.getRecipient().getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getReferenceId()
        ));
    }

    public record DeliverySummary(
            int recipientCount,
            int emailEligibleCount,
            int emailSentCount,
            int emailFailedCount,
            int emailSkippedCount
    ) {
    }

    public record ModuleAccessRequestResult(
            int notifiedAdminCount,
            boolean alreadyRequested,
            boolean alreadyGranted,
            boolean adminAvailable
    ) {
    }
}
