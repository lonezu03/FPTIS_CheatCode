package com.fittrack.rental;

import com.fittrack.common.exception.ConflictException;
import com.fittrack.rental.RentalDtos.*;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.util.Objects;
import java.util.TreeSet;

import static com.fittrack.rental.RentalAccess.*;

@Service
@Transactional
@RequiredArgsConstructor
class RentalPropertyService {
    private final RentalAccess access;
    private final RentalPropertyRepository properties;
    private final RentalRoomRepository rooms;
    private final RentalTenantRepository tenants;
    private final RentalStaffRepository staff;
    private final RentalContractRepository contracts;
    private final RentalReadingRepository readings;
    private final RentalNoticeRepository notices;

    Saved saveProperty(User actor, String id, PropertyInput input) {
        requireEnabled(actor);
        var property = id == null ? new RentalProperty() : access.manage(actor, id);
        property.checkVersion(input.version());
        if (id == null) property.ownerId = actor.getId();
        property.name = input.name().strip();
        property.address = clean(input.address());
        return new Saved(properties.save(property).id);
    }

    void deleteProperty(User actor, String id) {
        var property = access.manage(actor, id);
        if (rooms.existsByPropertyId(id) || tenants.existsByPropertyId(id) || staff.existsByPropertyId(id)) {
            throw new ConflictException("Khu vẫn còn phòng, khách thuê hoặc nhân viên");
        }
        notices.deleteByPropertyId(id);
        properties.delete(property);
    }

    Saved bank(User actor, String id, BankInput input) {
        var property = access.manage(actor, id);
        property.checkVersion(input.version());
        String qr = clean(input.qrUrl());
        if (qr != null) {
            try {
                URI uri = URI.create(qr);
                if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) {
                    throw new IllegalArgumentException();
                }
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("Đường dẫn ảnh QR phải dùng HTTPS và có tên máy chủ hợp lệ");
            }
        }
        property.bankName = clean(input.bankName());
        property.accountNumber = clean(input.accountNumber());
        property.accountName = clean(input.accountName());
        property.qrUrl = qr;
        return new Saved(id);
    }

    Saved grant(User actor, String propertyId, StaffInput input) {
        var property = access.manage(actor, propertyId);
        String userId = input.userId().strip();
        access.validateLink(property, userId);
        if (!PERMISSIONS.containsAll(input.permissions())) throw new IllegalArgumentException("Quyền nhân viên không hợp lệ");
        if (tenants.findByPropertyIdAndUserId(propertyId, userId).isPresent()) {
            throw new ConflictException("Tài khoản đã là người thuê tại khu này");
        }
        var member = staff.findByPropertyIdAndUserId(propertyId, userId).orElseGet(RentalStaff::new);
        if (!Objects.equals(input.id(), member.id) || member.id == null && input.version() != null) {
            throw new ConflictException("Quyền nhân viên đã thay đổi. Hãy tải lại danh sách.");
        }
        member.checkVersion(input.version());
        member.propertyId = propertyId;
        member.userId = userId;
        member.permissions = String.join(",", new TreeSet<>(input.permissions()));
        return new Saved(staff.save(member).id);
    }

    void revoke(User actor, String propertyId, String id) {
        access.manage(actor, propertyId);
        var member = staff.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        notices.deleteByPropertyIdAndRecipientId(propertyId, member.userId);
        staff.delete(member);
    }

    Saved saveRoom(User actor, String propertyId, String id, RoomInput input) {
        access.write(actor, propertyId, "rooms");
        var room = id == null ? new RentalRoom() : rooms.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        room.checkVersion(input.version());
        var name = input.name().strip();
        if (rooms.findByPropertyIdAndNameIgnoreCase(propertyId, name).filter(r -> !r.id.equals(id)).isPresent()) {
            throw new ConflictException("Tên phòng đã có trong khu trọ này");
        }
        if (input.maintenance() && id != null && contracts.findByPropertyIdAndRoomId(propertyId, id).stream()
                .anyMatch(c -> c.overlaps(today(), null))) {
            throw new ConflictException("Phòng còn hợp đồng hiện tại hoặc sắp tới nên chưa thể bảo trì");
        }
        room.propertyId = propertyId;
        room.name = name;
        room.rent = input.rent();
        room.maintenance = input.maintenance();
        room.note = clean(input.note());
        return new Saved(rooms.save(room).id);
    }

    void deleteRoom(User actor, String propertyId, String id) {
        access.write(actor, propertyId, "rooms");
        var room = rooms.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        if (!contracts.findByPropertyIdAndRoomId(propertyId, id).isEmpty() || readings.existsByRoomId(id)) {
            throw new ConflictException("Phòng đã có hợp đồng hoặc chỉ số điện nước");
        }
        rooms.delete(room);
    }

    Saved saveTenant(User actor, String propertyId, String id, TenantInput input) {
        var scope = access.write(actor, propertyId, "contracts");
        var tenant = id == null ? new RentalTenant() : tenants.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        tenant.checkVersion(input.version());
        String userId = clean(input.userId());
        if (!scope.owner() && userId != null) throw denied();
        if (scope.owner() && !Objects.equals(userId, tenant.userId)) {
            if (userId != null) {
                access.validateLink(scope.property(), userId);
                if (staff.findByPropertyIdAndUserId(propertyId, userId).isPresent()
                        || tenants.findByPropertyIdAndUserId(propertyId, userId).isPresent()) {
                    throw new ConflictException("Tài khoản đã liên kết với khu này");
                }
            }
            if (tenant.userId != null) notices.deleteByPropertyIdAndRecipientId(propertyId, tenant.userId);
            tenant.userId = userId;
        }
        tenant.propertyId = propertyId;
        tenant.name = input.name().strip();
        tenant.phone = clean(input.phone());
        tenant.note = clean(input.note());
        return new Saved(tenants.save(tenant).id);
    }

    void deleteTenant(User actor, String propertyId, String id) {
        var scope = access.write(actor, propertyId, "contracts");
        var tenant = tenants.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        if (contracts.existsByTenantId(id)) throw new ConflictException("Khách thuê đã có hợp đồng");
        if (tenant.userId != null) {
            scope.requireOwner();
            notices.deleteByPropertyIdAndRecipientId(propertyId, tenant.userId);
        }
        tenants.delete(tenant);
    }
}
