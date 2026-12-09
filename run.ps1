$env:JAVA_HOME="C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot"
$env:Path="$env:JAVA_HOME\bin;$env:Path"
$env:PGPASSWORD="password"
$env:DB_PASSWORD="password"
$env:SPRING_DATASOURCE_PASSWORD="password"
$env:BUCKET4J_ENABLED="false"

psql -U postgres -d prettynails -c "DO `$`$ DECLARE r RECORD; BEGIN FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP EXECUTE 'TRUNCATE TABLE ' || quote_ident(r.tablename) || ' RESTART IDENTITY CASCADE'; END LOOP; END `$`$;"

while ($true) { ./mvnw spring-boot:run }
