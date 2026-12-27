package com.fittrack.rental;

import com.fittrack.rental.RentalDtos.*;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import static com.fittrack.rental.RentalAccess.*;

@Service
@Transactional
@RequiredArgsConstructor
class RentalNoticeService {
    private final RentalAccess access;
    private final RentalNoticeRepository notices;
    private final RentalTenantRepository tenants;

    // Notices stay inside the property so that revoking membership also removes access.
    void send(String propertyId, String recipientId, String title, String message) {
        if (recipientId == null) return;
        var notice = new RentalNotice();
        notice.propertyId = propertyId;
        notice.recipientId = recipientId;
        notice.title = title;
        notice.message = message;
        notice.createdAt = now();
        notices.save(notice);
    }

    Count announce(User actor, String propertyId, NoticeInput input) {
        access.write(actor, propertyId, "notifications");
        var recipients = tenants.findByPropertyIdOrderByName(propertyId).stream()
                .filter(t -> input.tenantVersions().containsKey(t.id)).toList();
        recipients.forEach(t -> t.checkVersion(input.tenantVersions().get(t.id)));
        if (recipients.size() != input.tenantVersions().size() || recipients.stream().anyMatch(t -> t.userId == null)) {
            throw new IllegalArgumentException("Chỉ có thể gửi cho khách đã liên kết tài khoản trong khu");
        }
        for (var tenant : recipients) send(propertyId, tenant.userId, input.title().strip(), input.message().strip());
        return new Count(recipients.size());
    }

    Saved read(User actor, String propertyId, String id) {
        access.forProperty(actor, propertyId, true);
        var notice = notices.findByPropertyIdAndId(propertyId, id).filter(n -> actor.getId().equals(n.recipientId))
                .orElseThrow(RentalAccess::missing);
        if (notice.readAt == null) notice.readAt = now();
        return new Saved(id);
    }
}
