package com.fittrack.user.service;

import com.fittrack.common.exception.ConflictException;
import com.fittrack.common.exception.ResourceNotFoundException;
import com.fittrack.auth.service.AuthTokenService;
import com.fittrack.audit.service.AuditService;
import com.fittrack.user.dto.AdminUserDtos.AdminUserResponse;
import com.fittrack.user.dto.AdminUserDtos.AdminUserStats;
import com.fittrack.user.dto.AdminUserDtos.ResetPasswordRequest;
import com.fittrack.user.dto.AdminUserDtos.UpdateAdminUserRequest;
import com.fittrack.notification.push.PushSubscriptionRepository;
import com.fittrack.user.entity.User;
import com.fittrack.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import com.fittrack.common.dto.PageResponse;

@Service
@RequiredArgsConstructor
public class AdminUserService {

    private static final String ADMIN = "ADMIN";
    private static final Set<String> STATUS_FILTERS = Set.of("", "ACTIVE", "LOCKED", "UNVERIFIED", ADMIN);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthTokenService authTokenService;
    private final AuditService auditService;
    private final PushSubscriptionRepository pushSubscriptions;

    @Transactional(readOnly = true)
    public List<AdminUserResponse> getUsers(String keyword) {
        String normalizedKeyword = keyword == null ? "" : keyword.trim();
        return userRepository.searchForAdmin(normalizedKeyword)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminUserStats getStats() {
        return userRepository.adminStats();
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminUserResponse> getUsersPage(
            String keyword,
            String status,
            int page,
            int size
    ) {
        String normalizedKeyword = keyword == null ? "" : keyword.trim();
        String normalizedStatus = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!STATUS_FILTERS.contains(normalizedStatus)) {
            throw new IllegalArgumentException("Bộ lọc tài khoản không hợp lệ");
        }
        var result = userRepository.searchForAdminPage(
                normalizedKeyword,
                normalizedStatus,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100))
        ).map(this::toResponse);
        return PageResponse.from(result);
    }

    @Transactional
    public AdminUserResponse updateUser(
            User currentAdmin,
            String userId,
            UpdateAdminUserRequest request
    ) {
        User target = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));

        String nextRole = request.role() == null
                ? target.getRole()
                : request.role().trim().toUpperCase(Locale.ROOT);
        boolean nextActive = request.active() == null
                ? Boolean.TRUE.equals(target.getActive())
                : request.active();

        if (Objects.equals(currentAdmin.getId(), target.getId())
                && (!ADMIN.equals(nextRole) || !nextActive)) {
            throw new ConflictException(
                    "Bạn không thể tự thu hồi quyền admin hoặc khóa tài khoản đang đăng nhập"
            );
        }

        boolean removesActiveAdmin = ADMIN.equalsIgnoreCase(target.getRole())
                && Boolean.TRUE.equals(target.getActive())
                && (!ADMIN.equals(nextRole) || !nextActive);
        if (removesActiveAdmin
                && userRepository.countByRoleIgnoreCaseAndActiveTrue(ADMIN) <= 1) {
            throw new ConflictException("Hệ thống phải còn ít nhất một admin đang hoạt động");
        }

        if (request.fullName() != null) {
            target.setFullName(request.fullName().trim());
        }
        target.setRole(nextRole);
        target.setActive(nextActive);
        if (request.lunchEnabled() != null) {
            target.setLunchEnabled(request.lunchEnabled());
        }
        if (request.fitnessEnabled() != null) {
            target.setFitnessEnabled(request.fitnessEnabled());
        }
        if (request.healthEnabled() != null) {
            target.setHealthEnabled(request.healthEnabled());
        }
        if (request.chatbotEnabled() != null) {
            target.setChatbotEnabled(request.chatbotEnabled());
        }
        if (request.todoEnabled() != null) {
            target.setTodoEnabled(request.todoEnabled());
        }
        if (request.scheduleEnabled() != null) {
            target.setScheduleEnabled(request.scheduleEnabled());
        }
        if (request.quoteEnabled() != null) {
            target.setQuoteEnabled(request.quoteEnabled());
        }
        if (request.financeEnabled() != null) {
            target.setFinanceEnabled(request.financeEnabled());
        }
        if (request.journalEnabled() != null) {
            target.setJournalEnabled(request.journalEnabled());
        }
        if (request.rentalEnabled() != null) {
            target.setRentalEnabled(request.rentalEnabled());
        }
        AdminUserResponse response = toResponse(userRepository.save(target));
        auditService.record(currentAdmin, "USER_UPDATED", "USER", target.getId(), Map.ofEntries(
                Map.entry("role", target.getRole()), Map.entry("active", Boolean.TRUE.equals(target.getActive())),
                Map.entry("lunchEnabled", Boolean.TRUE.equals(target.getLunchEnabled())),
                Map.entry("fitnessEnabled", Boolean.TRUE.equals(target.getFitnessEnabled())),
                Map.entry("healthEnabled", Boolean.TRUE.equals(target.getHealthEnabled())),
                Map.entry("chatbotEnabled", Boolean.TRUE.equals(target.getChatbotEnabled())),
                Map.entry("todoEnabled", Boolean.TRUE.equals(target.getTodoEnabled())),
                Map.entry("scheduleEnabled", Boolean.TRUE.equals(target.getScheduleEnabled())),
                Map.entry("quoteEnabled", Boolean.TRUE.equals(target.getQuoteEnabled())),
                Map.entry("financeEnabled", Boolean.TRUE.equals(target.getFinanceEnabled())),
                Map.entry("journalEnabled", Boolean.TRUE.equals(target.getJournalEnabled())),
                Map.entry("rentalEnabled", Boolean.TRUE.equals(target.getRentalEnabled()))
        ));
        return response;
    }

    @Transactional
    public void deleteLockedUser(User currentAdmin, String userId) {
        User target = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
        if (Boolean.TRUE.equals(target.getActive())) {
            throw new ConflictException("Chỉ được xóa tài khoản đã bị khóa");
        }
        if (Objects.equals(currentAdmin.getId(), target.getId())) {
            throw new ConflictException("Không thể tự xóa tài khoản đang đăng nhập");
        }

        String targetId = target.getId();
        String targetEmail = target.getEmail();
        authTokenService.revokeAllSessions(target);
        pushSubscriptions.deleteByUserId(targetId);
        target.setActive(false);
        target.setEmail("deleted+" + targetId + "@invalid.fittrack.local");
        target.setFullName("Tài khoản đã xóa");
        target.setPassword(UUID.randomUUID().toString());
        target.setDeletedAt(LocalDateTime.now());
        target.setLunchEnabled(false);
        target.setFitnessEnabled(false);
        target.setHealthEnabled(false);
        target.setChatbotEnabled(false);
        target.setTodoEnabled(false);
        target.setScheduleEnabled(false);
        target.setQuoteEnabled(false);
        target.setFinanceEnabled(false);
        target.setJournalEnabled(false);
        target.setRentalEnabled(false);
        userRepository.save(target);
        auditService.record(currentAdmin, "USER_DELETED", "USER", targetId, Map.of(
                "email", targetEmail,
                "reason", "LOCKED_ACCOUNT_ANONYMIZED"
        ));
    }

    @Transactional
    public void resetPassword(User currentAdmin, String userId, ResetPasswordRequest request) {
        User target = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
        target.setPassword(passwordEncoder.encode(request.newPassword()));
        target.setPasswordChangeRequired(true);
        authTokenService.revokeAllSessions(target);
        userRepository.save(target);
        auditService.record(currentAdmin, "USER_PASSWORD_RESET", "USER", target.getId(), Map.of(
                "forceChange", true
        ));
    }

    private AdminUserResponse toResponse(User user) {
        return new AdminUserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getRole(),
                Boolean.TRUE.equals(user.getActive()),
                Boolean.TRUE.equals(user.getEmailVerified()),
                Boolean.TRUE.equals(user.getLunchEnabled()),
                Boolean.TRUE.equals(user.getFitnessEnabled()),
                Boolean.TRUE.equals(user.getHealthEnabled()),
                Boolean.TRUE.equals(user.getChatbotEnabled()),
                Boolean.TRUE.equals(user.getTodoEnabled()),
                Boolean.TRUE.equals(user.getScheduleEnabled()),
                Boolean.TRUE.equals(user.getQuoteEnabled()),
                Boolean.TRUE.equals(user.getFinanceEnabled()),
                Boolean.TRUE.equals(user.getJournalEnabled()),
                Boolean.TRUE.equals(user.getRentalEnabled()),
                user.getCreatedAt()
        );
    }
}
