FROM maven:3.9-eclipse-temurin-25 AS build

WORKDIR /build

COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:25-jre

WORKDIR /app

COPY --from=build /build/target/backend-1.0-SNAPSHOT.jar app.jar

ENV SERVER_ADDRESS=0.0.0.0
ENV SERVER_PORT=8085

EXPOSE 8085

ENTRYPOINT ["java", "-jar", "app.jar"]
