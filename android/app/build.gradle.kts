plugins { id("com.android.application") }

// The signing key is never in the repository (it is public): CI takes it from GitHub Secrets. Without it a release
// build stays unsigned, so that nobody installs an app that a later one could not update.
val key = System.getenv("KINOTURA_KEYSTORE")

android {
    namespace = "app.kinotura"
    compileSdk = 35
    defaultConfig {
        applicationId = "app.kinotura"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("KINOTURA_VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("KINOTURA_VERSION_NAME") ?: "1.0"
    }
    signingConfigs {
        if (key != null) create("release") {
            storeFile = file(key)
            storePassword = System.getenv("KINOTURA_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("KINOTURA_KEY_ALIAS") ?: "kinotura"
            keyPassword = System.getenv("KINOTURA_KEYSTORE_PASSWORD")
        }
    }
    buildTypes {
        getByName("debug") { applicationIdSuffix = ".uji" }
        getByName("release") {
            isMinifyEnabled = false
            if (key != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    // The site as it was when this app was built, for a first start without internet (tools/android-assets.sh).
    sourceSets { getByName("main") { assets.srcDirs("src/main/assets", "build/site") } }
    androidResources { noCompress += listOf("woff2", "woff", "png") }
    lint { abortOnError = true; disable += setOf("SetJavaScriptEnabled", "JavascriptInterface") }
}

dependencies {
    // Google's own sign-in on the phone. Google allows none in a web page inside an app.
    implementation("com.google.android.gms:play-services-auth:22.0.0")
}
