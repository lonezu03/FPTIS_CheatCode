package com.fittrack.rental;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.NoRepositoryBean;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

interface RentalPropertyRepository extends JpaRepository<RentalProperty, String> {
    @Query("""
            select p from RentalProperty p where p.ownerId = :userId
            or exists (select s.id from RentalStaff s where s.propertyId = p.id and s.userId = :userId)
            or exists (select t.id from RentalTenant t where t.propertyId = p.id and t.userId = :userId)
            order by p.name, p.id
            """)
    List<RentalProperty> accessible(String userId);

    // Serialize related changes within one property, including checks across multiple tables.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from RentalProperty p where p.id = :id")
    Optional<RentalProperty> lock(String id);
}

@NoRepositoryBean
interface RentalChildren<T extends RentalChild> extends JpaRepository<T, String> {
    Optional<T> findByPropertyIdAndId(String propertyId, String id);
    boolean existsByPropertyId(String propertyId);
}

interface RentalStaffRepository extends RentalChildren<RentalStaff> {
    Optional<RentalStaff> findByPropertyIdAndUserId(String propertyId, String userId);
    List<RentalStaff> findByPropertyId(String propertyId);
    List<RentalStaff> findByUserId(String userId);
}

interface RentalRoomRepository extends RentalChildren<RentalRoom> {
    List<RentalRoom> findByPropertyIdOrderByName(String propertyId);
    Optional<RentalRoom> findByPropertyIdAndNameIgnoreCase(String propertyId, String name);
}

interface RentalTenantRepository extends RentalChildren<RentalTenant> {
    List<RentalTenant> findByPropertyIdOrderByName(String propertyId);
    Optional<RentalTenant> findByPropertyIdAndUserId(String propertyId, String userId);
}

interface RentalContractRepository extends RentalChildren<RentalContract> {
    List<RentalContract> findByPropertyIdOrderByStartDateDesc(String propertyId);
    List<RentalContract> findByPropertyIdAndTenantIdOrderByStartDateDesc(String propertyId, String tenantId);
    List<RentalContract> findByPropertyIdAndRoomId(String propertyId, String roomId);
    boolean existsByTenantId(String tenantId);
}

interface RentalReadingRepository extends RentalChildren<RentalReading> {
    List<RentalReading> findByPropertyIdAndPeriodIn(String propertyId, Collection<String> periods);
    Optional<RentalReading> findByPropertyIdAndRoomIdAndPeriod(String propertyId, String roomId, String period);
    boolean existsByRoomId(String roomId);
}

interface RentalInvoiceRepository extends RentalChildren<RentalInvoice> {
    // Include outstanding balances and pending requests from other periods so they are never hidden.
    @Query("""
            select i from RentalInvoice i join RentalContract c on i.contractId = c.id
            where i.propertyId = :propertyId and (:tenantId is null or c.tenantId = :tenantId)
              and (i.period = :period
                or i.total > (select coalesce(sum(p.amount), 0) from RentalPayment p
                              where p.invoiceId = i.id and p.status in ('APPROVED', 'RECORDED'))
                or exists (select p.id from RentalPayment p where p.invoiceId = i.id and p.status = 'PENDING'))
            order by i.period desc, i.dueDate, i.roomId
            """)
    List<RentalInvoice> visible(String propertyId, String tenantId, String period);
    List<RentalInvoice> findByPropertyIdAndPeriod(String propertyId, String period);
    @Query("select i.readingId from RentalInvoice i where i.propertyId = :propertyId and i.period in :periods")
    List<String> issuedReadings(String propertyId, Collection<String> periods);
    List<RentalInvoice> findByContractId(String contractId);
    boolean existsByReadingId(String readingId);
}

interface RentalPaymentRepository extends RentalChildren<RentalPayment> {
    List<RentalPayment> findByPropertyIdAndInvoiceIdInOrderByCreatedAtDesc(String propertyId, Collection<String> invoiceIds);
    List<RentalPayment> findByInvoiceId(String invoiceId);
    boolean existsByInvoiceId(String invoiceId);
    Optional<RentalPayment> findByCreatedByAndOperationId(String userId, String operationId);
}

interface RentalNoticeRepository extends RentalChildren<RentalNotice> {
    List<RentalNotice> findTop50ByPropertyIdAndRecipientIdOrderByCreatedAtDesc(String propertyId, String recipientId);
    void deleteByPropertyIdAndRecipientId(String propertyId, String recipientId);
    void deleteByPropertyId(String propertyId);
}
