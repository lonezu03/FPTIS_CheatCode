package com.fittrack.rental;

import com.fittrack.common.exception.ConflictException;
import com.fittrack.rental.RentalDtos.*;
import com.fittrack.user.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

import static com.fittrack.rental.RentalAccess.*;

@Service
@Transactional
@RequiredArgsConstructor
class RentalLeaseService {
    private final RentalAccess access;
    private final RentalRoomRepository rooms;
    private final RentalTenantRepository tenants;
    private final RentalContractRepository contracts;
    private final RentalReadingRepository readings;
    private final RentalInvoiceRepository invoices;

    Saved saveContract(User actor, String propertyId, String id, ContractInput input) {
        access.write(actor, propertyId, "contracts");
        var contract = id == null ? new RentalContract() : contracts.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        contract.checkVersion(input.version());
        var room = rooms.findByPropertyIdAndId(propertyId, input.roomId()).orElseThrow(RentalAccess::missing);
        var tenant = tenants.findByPropertyIdAndId(propertyId, input.tenantId()).orElseThrow(RentalAccess::missing);
        if (room.maintenance) throw new ConflictException("Phòng đang bảo trì");
        if (input.endDate() != null && input.endDate().isBefore(input.startDate())) {
            throw new IllegalArgumentException("Ngày kết thúc phải từ ngày bắt đầu trở đi");
        }
        if (contracts.findByPropertyIdAndRoomId(propertyId, room.id).stream()
                .anyMatch(c -> !c.id.equals(id) && c.overlaps(input.startDate(), input.endDate()))) {
            throw new ConflictException("Phòng đã có hợp đồng trùng thời gian thuê");
        }
        List<RentalInvoice> issued = id == null ? List.of() : invoices.findByContractId(id);
        if (!issued.isEmpty() && (!contract.roomId.equals(room.id) || !contract.tenantId.equals(tenant.id))) {
            throw new ConflictException("Không thể đổi phòng hoặc người thuê sau khi lập hóa đơn");
        }
        contract.propertyId = propertyId;
        contract.roomId = room.id;
        contract.tenantId = tenant.id;
        contract.startDate = input.startDate();
        contract.endDate = input.endDate();
        contract.rent = input.rent();
        contract.deposit = input.deposit();
        contract.note = clean(input.note());
        validateHistory(contract, issued);
        return new Saved(contracts.save(contract).id);
    }

    Saved endContract(User actor, String propertyId, String id, LocalDate date, long version) {
        access.write(actor, propertyId, "contracts");
        var contract = contracts.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        contract.checkVersion(version);
        if (date.isBefore(contract.startDate) || contract.endDate != null && date.isAfter(contract.endDate)) {
            throw new IllegalArgumentException("Ngày trả phòng phải nằm trong thời gian thuê");
        }
        contract.endDate = date;
        validateHistory(contract, invoices.findByContractId(id));
        return new Saved(contract.id);
    }

    private void validateHistory(RentalContract contract, List<RentalInvoice> issued) {
        for (var invoice : issued) {
            var period = month(invoice.period);
            if (!contract.overlaps(period.atDay(1), period.atEndOfMonth())) {
                throw new ConflictException("Thời gian thuê phải bao gồm kỳ đã lập hóa đơn " + invoice.period);
            }
        }
    }

    void deleteContract(User actor, String propertyId, String id) {
        access.write(actor, propertyId, "contracts");
        var contract = contracts.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        if (!invoices.findByContractId(id).isEmpty()) throw new ConflictException("Hợp đồng đã có hóa đơn");
        contracts.delete(contract);
    }

    Saved saveReading(User actor, String propertyId, String id, ReadingInput input) {
        access.write(actor, propertyId, "readings");
        var room = rooms.findByPropertyIdAndId(propertyId, input.roomId()).orElseThrow(RentalAccess::missing);
        String period = month(input.month()).toString();
        if (input.electricPrevious().compareTo(input.electricCurrent()) > 0
                || input.waterPrevious().compareTo(input.waterCurrent()) > 0) {
            throw new IllegalArgumentException("Chỉ số cuối kỳ không được nhỏ hơn đầu kỳ");
        }
        var reading = id == null ? new RentalReading() : editableReading(propertyId, id);
        reading.checkVersion(input.version());
        if (id != null && (!room.id.equals(reading.roomId) || !period.equals(reading.period))) {
            throw new ConflictException("Không thể chuyển chỉ số sang phòng hoặc kỳ khác");
        }
        if (id == null && readings.findByPropertyIdAndRoomIdAndPeriod(propertyId, room.id, period).isPresent()) {
            throw new ConflictException("Phòng đã có chỉ số trong kỳ này");
        }
        reading.propertyId = propertyId;
        reading.roomId = room.id;
        reading.period = period;
        reading.electricPrevious = input.electricPrevious();
        reading.electricCurrent = input.electricCurrent();
        reading.electricRate = input.electricRate();
        reading.waterPrevious = input.waterPrevious();
        reading.waterCurrent = input.waterCurrent();
        reading.waterRate = input.waterRate();
        return new Saved(readings.save(reading).id);
    }

    void deleteReading(User actor, String propertyId, String id) {
        access.write(actor, propertyId, "readings");
        readings.delete(editableReading(propertyId, id));
    }

    private RentalReading editableReading(String propertyId, String id) {
        var reading = readings.findByPropertyIdAndId(propertyId, id).orElseThrow(RentalAccess::missing);
        if (invoices.existsByReadingId(id)) throw new ConflictException("Chỉ số đã được chốt vào hóa đơn");
        return reading;
    }
}
