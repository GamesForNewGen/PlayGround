package com.gemrush.game

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.*
import androidx.activity.ComponentActivity
import com.android.billingclient.api.*
import com.google.android.gms.ads.*
import com.google.android.gms.ads.interstitial.*

class MainActivity : ComponentActivity() {
    private lateinit var webView: WebView
    private lateinit var billing: BillingClient
    private var interstitial: InterstitialAd? = null

    private val productIds = listOf("coins_500", "coins_1500")

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        MobileAds.initialize(this) {}

        webView = WebView(this)
        setContentView(webView)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.settings.allowFileAccess = true
        webView.settings.allowFileAccessFromFileURLs = false
        webView.settings.allowUniversalAccessFromFileURLs = false
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG_BUILD)
        webView.webViewClient = WebViewClient()
        webView.addJavascriptInterface(AndroidBillingBridge(), "AndroidBilling")
        webView.addJavascriptInterface(AndroidAdsBridge(), "AndroidAds")
        webView.loadUrl("file:///android_asset/index.html")

        setupBilling()
        loadInterstitial()
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    private fun setupBilling() {
        billing = BillingClient.newBuilder(this)
            .setListener { _, purchases -> handlePurchases(purchases) }
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build()

        billing.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(result: BillingResult) {
                if (result.responseCode == BillingClient.BillingResponseCode.OK) {
                    queryProducts()
                }
            }
            override fun onBillingServiceDisconnected() {}
        })
    }

    private fun queryProducts() {
        val params = QueryProductDetailsParams.newBuilder()
            .setProductList(productIds.map { id ->
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(id)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()
            }).build()

        billing.queryProductDetailsAsync(params) { _, result ->
            androidProductDetails = result.associateBy { it.productId }
        }
    }

    private var androidProductDetails: Map<String, ProductDetails> = emptyMap()

    private fun handlePurchases(purchases: List<Purchase>?) {
        purchases.orEmpty().forEach { purchase ->
            if (purchase.purchaseState == Purchase.PurchaseState.PURCHASED && !purchase.isAcknowledged) {
                val consumeParams = ConsumeParams.newBuilder()
                    .setPurchaseToken(purchase.purchaseToken)
                    .build()
                billing.consumeAsync(consumeParams) { _, _ ->
                    purchase.products.firstOrNull()?.let { productId ->
                        val amount = if (productId == "coins_500") 500 else 1500
                        webView.post {
                            webView.evaluateJavascript("addPurchasedCoins($amount)", null)
                        }
                    }
                }
            }
        }
    }

    private fun loadInterstitial() {
        InterstitialAd.load(this, "ca-app-pub-3940256099942544/1033173712",
            AdRequest.Builder().build(),
            object : InterstitialAdLoadCallback() {
                override fun onAdLoaded(ad: InterstitialAd) { interstitial = ad }
                override fun onAdFailedToLoad(error: LoadAdError) { interstitial = null }
            })
    }

    inner class AndroidBillingBridge {
        @JavascriptInterface
        fun purchaseCoins(amount: String, price: String) {
            val productId = if (amount == "500") "coins_500" else "coins_1500"
            val details = androidProductDetails[productId]
            if (details == null) {
                webView.post { webView.evaluateJavascript("toast('Τα προϊόντα δεν είναι έτοιμα ακόμη',true)", null) }
                return
            }
            val offer = details.oneTimePurchaseOfferDetails
            val params = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(listOf(
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(details)
                        .build()
                ))
                .build()
            billing.launchBillingFlow(this@MainActivity, params)
        }

    }

    inner class AndroidAdsBridge {
        @JavascriptInterface
        fun showInterstitial() {
            webView.post {
                interstitial?.show(this@MainActivity) ?: loadInterstitial()
            }
        }
    }
}
