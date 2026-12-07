import com.diffplug.gradle.spotless.KotlinExtension
import com.vanniktech.maven.publish.JavadocJar
import com.vanniktech.maven.publish.KotlinJvm
import com.vanniktech.maven.publish.SourcesJar
import org.gradle.api.tasks.testing.logging.TestExceptionFormat
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.dsl.KotlinVersion

plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.spotless)
    alias(libs.plugins.maven.publish)
}

kotlin {
    explicitApi()
    // kotlin-stdlib comes in at the version kotlinx.serialization 1.13 needs
    coreLibrariesVersion = "2.4.10"
    compilerOptions {
        jvmTarget = JvmTarget.JVM_17
        // Only APIs Java 17 has, whichever JDK compiles it
        freeCompilerArgs.add("-Xjdk-release=17")
        // Kotlin 2.3 and newer can read the library's metadata
        apiVersion = KotlinVersion.KOTLIN_2_3
        languageVersion = KotlinVersion.KOTLIN_2_3
        allWarningsAsErrors = true
    }
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

tasks.withType<JavaCompile>().configureEach {
    options.release = 17
    options.compilerArgs.addAll(listOf("-Xlint:all", "-Werror"))
}

dependencies {
    // OkHttpClient is in the public API (QrdxClient.Builder.httpClient), and
    // the models carry kotlinx.serialization's annotations, which javac looks
    // up on a Java project's compile classpath
    api(libs.okhttp)
    api(libs.kotlinx.serialization.json)

    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testRuntimeOnly(libs.junit.launcher)
    testImplementation(libs.mockwebserver)
    testImplementation(libs.json.schema.validator)
}

val openapi: RegularFile = layout.projectDirectory.file("../../apps/app/public/openapi.json")

tasks.test {
    useJUnitPlatform()
    maxHeapSize = "512m"
    maxParallelForks = 1
    inputs.file(openapi).withPathSensitivity(PathSensitivity.NONE).withPropertyName("openapi")
    systemProperty("qrdx.openapi", openapi.asFile.absolutePath)
    systemProperty("qrdx.version", version.toString())
    // The tests set their own key and base URL; the machine's must not leak in
    environment("QRDX_API_KEY", "")
    environment("QRDX_BASE_URL", "")
    testLogging {
        events("failed", "skipped")
        exceptionFormat = TestExceptionFormat.FULL
    }
}

spotless {
    kotlin {
        target("src/main/**/*.kt")
        ktlint(libs.versions.ktlint.get())
    }
    // Tests compare against long literal JSON
    format("kotlinTest", KotlinExtension::class.java) {
        target("src/test/**/*.kt")
        ktlint(libs.versions.ktlint.get()).editorConfigOverride(mapOf("max_line_length" to 180))
    }
    kotlinGradle {
        ktlint(libs.versions.ktlint.get())
    }
    java {
        target("src/**/*.java")
        googleJavaFormat()
    }
}

mavenPublishing {
    configure(KotlinJvm(javadocJar = JavadocJar.Empty(), sourcesJar = SourcesJar.Sources()))
    coordinates("dev.qrdx", "qrdx", version.toString())
    publishToMavenCentral()
    // The release job has the key; publishToMavenLocal works without one
    if (providers.gradleProperty("signingInMemoryKey").isPresent) {
        signAllPublications()
    }
    pom {
        name = "QRdx"
        description = "Java and Kotlin client for the QRdx API: dynamic QR codes, scans, barcodes, images and webhooks."
        inceptionYear = "2026"
        url = "https://github.com/qrdxinc/qrdx/tree/main/sdks/jvm"
        licenses {
            license {
                name = "MIT"
                url = "https://github.com/qrdxinc/qrdx/blob/main/sdks/jvm/LICENSE"
                distribution = "repo"
            }
        }
        developers {
            developer {
                id = "qrdx"
                name = "QRdx"
                email = "support@qrdx.dev"
                url = "https://qrdx.dev"
            }
        }
        scm {
            url = "https://github.com/qrdxinc/qrdx/tree/main/sdks/jvm"
            connection = "scm:git:https://github.com/qrdxinc/qrdx.git"
            developerConnection = "scm:git:ssh://git@github.com/qrdxinc/qrdx.git"
        }
        // OkHttp 5's "okhttp" artifact is empty without Gradle metadata: Gradle
        // picks okhttp-jvm or okhttp-android from it, Maven reads only the POM.
        // So the POM names okhttp-jvm (Maven builds aren't Android builds) and
        // the Gradle module file keeps okhttp.
        withXml {
            val dependencies = asElement().getElementsByTagName("dependency")
            for (index in 0 until dependencies.length) {
                val dependency = dependencies.item(index) as org.w3c.dom.Element
                val group = dependency.getElementsByTagName("groupId").item(0).textContent
                val artifact = dependency.getElementsByTagName("artifactId").item(0)
                if (group == "com.squareup.okhttp3" && artifact.textContent == "okhttp") {
                    artifact.textContent = "okhttp-jvm"
                }
            }
        }
    }
}
