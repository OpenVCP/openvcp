package org.openvcp.manager.database.repository;

import org.openvcp.manager.database.entity.TaskEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<TaskEntity, UUID> {

    @Query("""
        SELECT t.status, count(t)
        FROM TaskEntity t
        GROUP BY t.status
        """)
    List<Object[]> countByStatus();

    @Query("""
        SELECT t.type, count(t)
        FROM TaskEntity t
        GROUP BY t.type
        ORDER BY count(t) DESC
        """)
    List<Object[]> countByType();

    @Query("""
        SELECT CAST(t.createdAt AS date) as day, count(t)
        FROM TaskEntity t
        WHERE t.createdAt IS NOT NULL
        GROUP BY CAST(t.createdAt AS date)
        ORDER BY day
        """)
    List<Object[]> countByDay();

    long countByStatus(String status);

    @Query("""
        SELECT t.status, count(t)
        FROM TaskEntity t
        WHERE t.createdAt >= :since
        GROUP BY t.status
        """)
    List<Object[]> countByStatusSince(@Param("since") OffsetDateTime since);

    long countByCreatedAtAfter(OffsetDateTime since);
}
