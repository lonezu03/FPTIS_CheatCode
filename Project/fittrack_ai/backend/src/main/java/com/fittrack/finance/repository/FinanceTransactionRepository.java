package com.fittrack.finance.repository;
import com.fittrack.finance.entity.FinanceTransaction;
import com.fittrack.user.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import java.time.LocalDateTime;
import java.util.*;
public interface FinanceTransactionRepository extends JpaRepository<FinanceTransaction,String>, JpaSpecificationExecutor<FinanceTransaction>{
    @org.springframework.data.jpa.repository.Query("select count(t)>0 from FinanceTransaction t left join t.destinationAccount destination where t.user=:user and (t.account.id=:accountId or destination.id=:accountId)")
    boolean hasAccountHistory(@org.springframework.data.repository.query.Param("user") User user,@org.springframework.data.repository.query.Param("accountId") String accountId);
    Optional<FinanceTransaction> findByIdAndUser(String id, User user);
    /** Posted transactions of [from, to): midnight of the next month belongs to the next month only. */
    @org.springframework.data.jpa.repository.Query("""
            select t from FinanceTransaction t join fetch t.account left join fetch t.destinationAccount left join fetch t.category
            where t.user=:user and t.status='POSTED' and t.occurredAt>=:from and t.occurredAt<:to""")
    List<FinanceTransaction> findPosted(@org.springframework.data.repository.query.Param("user") User user,
                                        @org.springframework.data.repository.query.Param("from") LocalDateTime from,
                                        @org.springframework.data.repository.query.Param("to") LocalDateTime to);
}
