-- Local Manager role. Peer authentication and read-only access to the v1 tables.
CREATE ROLE openvcp LOGIN;
GRANT SELECT ON users, roles, user_roles, host, task, event, audit_log, cluster_reservation TO openvcp;

-- No direct table writes. Restrict the writer to native driver events.
CREATE FUNCTION public.openvcp_driver_event(subject uuid, operation text, target text, result text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  WITH logged AS (
    INSERT INTO public.audit_log(actor,action,resource,outcome)
    SELECT u.username,operation,target,result
    FROM public.users u
    JOIN public.user_roles ur ON ur.user_id=u.id
    JOIN public.roles r ON r.id=ur.role_id
    WHERE u.id=subject AND u.enabled AND r.name='ADMIN'
      AND operation IN ('pool.create','switch.create','pool.delete','switch.delete',
                        'interface-state.update','interface-mtu.update','machine.create',
                        'machine.delete','machine.start','machine.shutdown','machine.stop',
                        'machine.pause','machine.resume','machine.restart','machine.clone','container.create','container.start',
                        'container.shutdown','container.force-stop','volume.create','volume.delete',
                        'snapshot.create','snapshot.restore','snapshot.delete')
      AND ((operation IN ('pool.create','switch.create','pool.delete','switch.delete',
                          'machine.create','machine.delete','machine.start','machine.shutdown',
                          'machine.stop','machine.pause','machine.resume','machine.restart','machine.clone','container.create',
                          'container.start','container.shutdown','container.force-stop')
            AND target ~ '^[a-z][a-z0-9-]{0,62}$')
        OR (operation IN ('volume.create','volume.delete')
            AND target ~ '^[a-z][a-z0-9-]{0,62}/[a-z][a-z0-9-]{0,62}$')
        OR (operation IN ('snapshot.create','snapshot.restore','snapshot.delete')
            AND target ~ '^[a-z][a-z0-9-]{0,62}/[a-z][a-z0-9-]{0,62}$')
        OR (operation IN ('interface-state.update','interface-mtu.update')
            AND target ~ '^[A-Za-z0-9_.-]{1,15}$' AND target <> 'lo'))
      AND result IN ('requested','created','conflict','failed','deleted','updated','unknown')
    RETURNING id
  ) SELECT EXISTS (SELECT FROM logged)
$$;
REVOKE ALL ON FUNCTION public.openvcp_driver_event(uuid,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.openvcp_driver_event(uuid,text,text,text) TO openvcp;

-- Native cluster placements. The Manager process is the only writer; these
-- functions re-enforce the scheduler limits and stay idempotent per key.
CREATE FUNCTION public.openvcp_cluster_reserve(pkey text, pnode text, pkind text, pvcpu bigint, pmemory bigint, pdisk bigint)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  WITH valid AS (
    SELECT pkey AS k, pnode AS n, pkind AS kd, pvcpu AS v, pmemory AS m, pdisk AS d
    WHERE pkind IN ('lxc','qemu') AND pvcpu > 0 AND pmemory > 0 AND pdisk > 0
      AND char_length(pkey) BETWEEN 1 AND 128 AND char_length(pnode) BETWEEN 1 AND 253
  ),
  written AS (
    INSERT INTO public.cluster_reservation(reservation_key,node,kind,vcpu,memory_bytes,disk_bytes)
    SELECT k,n,kd,v,m,d FROM valid
    ON CONFLICT (reservation_key) DO NOTHING
    RETURNING reservation_key
  )
  SELECT EXISTS (SELECT 1 FROM written)
    OR EXISTS (
      SELECT 1 FROM public.cluster_reservation cr JOIN valid ON true
      WHERE cr.reservation_key = valid.k AND cr.node = valid.n AND cr.kind = valid.kd
        AND cr.vcpu = valid.v AND cr.memory_bytes = valid.m AND cr.disk_bytes = valid.d
    )
$$;

CREATE FUNCTION public.openvcp_cluster_release(pkey text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
  WITH deleted AS (
    DELETE FROM public.cluster_reservation
    WHERE reservation_key = pkey AND char_length(pkey) BETWEEN 1 AND 128
    RETURNING reservation_key
  )
  SELECT EXISTS (SELECT 1 FROM deleted)
$$;

REVOKE ALL ON FUNCTION public.openvcp_cluster_reserve(text,text,text,bigint,bigint,bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.openvcp_cluster_release(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.openvcp_cluster_reserve(text,text,text,bigint,bigint,bigint) TO openvcp;
GRANT EXECUTE ON FUNCTION public.openvcp_cluster_release(text) TO openvcp;
