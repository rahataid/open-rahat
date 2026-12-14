-- Plugin roles must not change which organization a transaction works for, or SQL injected into
-- one of their queries could. Core sets it with set_config, so its role keeps that function.
REVOKE EXECUTE ON FUNCTION pg_catalog.set_config(text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pg_catalog.set_config(text, text, boolean) TO openrahat_app;
