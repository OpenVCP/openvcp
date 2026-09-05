[root@openvcp openvcp]# tail -f /tmp/openvcp-manager.log
2026-09-05 03:56:38.932 [http-nio-8080-exec-1] DEBUG o.s.security.web.FilterChainProxy - Securing GET /actuator/health
2026-09-05 03:56:38.949 [http-nio-8080-exec-1] DEBUG o.s.s.w.a.AnonymousAuthenticationFilter - Set SecurityContextHolder to anonymous SecurityContext
2026-09-05 03:56:38.974 [http-nio-8080-exec-1] DEBUG o.s.s.w.s.HttpSessionRequestCache - Saved request http://localhost:8080/actuator/health?continue to session
2026-09-05 03:57:10.485 [http-nio-8080-exec-2] DEBUG o.s.security.web.FilterChainProxy - Securing GET /actuator/health
2026-09-05 03:57:10.487 [http-nio-8080-exec-2] DEBUG o.s.s.w.a.AnonymousAuthenticationFilter - Set SecurityContextHolder to anonymous SecurityContext
2026-09-05 03:57:10.490 [http-nio-8080-exec-2] DEBUG o.s.s.w.s.HttpSessionRequestCache - Saved request http://localhost:8080/actuator/health?continue to session
2026-09-05 04:04:26.931 [SpringApplicationShutdownHook] INFO  o.s.o.j.LocalContainerEntityManagerFactoryBean - Closing JPA EntityManagerFactory for persistence unit 'default'
[INFO] ------------------------------------------------------------------------
[INFO] BUILD FAILURE
[INFO] ------------------------------------------------------------------------
-----------
# novos erros:
- ao abrir: https://10.105.0.205:8443/
Whitelabel Error Page
This application has no explicit mapping for /error, so you are seeing this as a fallback.

Sat Sep 05 14:51:33 BRT 2026
There was an unexpected error (type=Not Found, status=404).

----- quero poder usar apenas o IP do host (linux) seja qual for o IP!
- atualmente o IP é: 10.105.0.205 mas poderia ser qualquer um! o IP e apenas o IP ao abrir no browser: exemplo: 10.105.0.205 -> redirect https://10.105.0.205/ sem portas mostrando ex: https://10.105.0.205:8443/ apenas o IP! mas a porta usada deve ser a definida
------------------------------------------------------------------------
# credenciais de frontend:
- user: openvcp
- pass: openvcp
------------------------------------------------------------------------
- não deve conter branco no frontend! apenas as cores definidas exatamente iguais ao: https://github.com/rsdenck/obws
