package com.fittrack.finance.repository;
import com.fittrack.finance.entity.FinanceAccount;
import com.fittrack.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface FinanceAccountRepository extends JpaRepository<FinanceAccount,String>{
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select a from FinanceAccount a where a.user = :user order by a.id")
    List<FinanceAccount> lockByOwner(@org.springframework.data.repository.query.Param("user") User user);
    /** Accounts with the sum of their posted movements, computed by the database instead of loading the whole history. */
    @org.springframework.data.jpa.repository.Query("""
            select a as account,
              (select coalesce(sum(case when t.type='INCOME' then t.amount else -t.amount end),0) from FinanceTransaction t
                where t.account=a and t.status='POSTED') as moved,
              (select coalesce(sum(t.amount),0) from FinanceTransaction t
                where t.destinationAccount=a and t.type='TRANSFER' and t.status='POSTED') as received
            from FinanceAccount a where a.user=:user order by a.active desc, a.createdAt asc""")
    List<AccountMovement> findWithMovements(@org.springframework.data.repository.query.Param("user") User user);
    interface AccountMovement { FinanceAccount getAccount(); java.math.BigDecimal getMoved(); java.math.BigDecimal getReceived(); }
    Optional<FinanceAccount> findByIdAndUser(String id, User user);
}
