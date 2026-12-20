-- Local Manager role. Peer authentication and read-only access to the v1 tables.
CREATE ROLE openvcp LOGIN;
GRANT SELECT ON users, roles, user_roles, host, task, event, audit_log TO openvcp;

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
      AND operation IN ('pool.create','switch.create','pool.delete','switch.delete')
      AND target ~ '^[a-z][a-z0-9-]{0,9}$'
      AND result IN ('requested','created','conflict','failed','deleted','unknown')
    RETURNING id
  ) SELECT EXISTS (SELECT FROM logged)
$$;
REVOKE ALL ON FUNCTION public.openvcp_driver_event(uuid,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.openvcp_driver_event(uuid,text,text,text) TO openvcp;
