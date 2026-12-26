package br.salomao.espacoskate;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

/** Navegador simples dentro do app: Instagram, Sikana, buscas de vídeo e páginas de fonte. */
public class BrowserActivity extends Activity {
    private WebView web;
    private TelaCheia telaCheia;
    private String inicial;
    private Dublagem dublagem;

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView botao(String texto, String descricao) {
        TextView t = new TextView(this);
        t.setText(texto);
        t.setContentDescription(descricao);
        t.setTextColor(getColor(R.color.amarelo));
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        t.setTypeface(null, android.graphics.Typeface.BOLD);
        t.setGravity(Gravity.CENTER);
        t.setPadding(dp(16), 0, dp(16), 0);
        t.setMinHeight(dp(52));
        t.setMinWidth(dp(52));
        return t;
    }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        inicial = getIntent().getStringExtra("url");
        if (inicial == null || !inicial.startsWith("https://")) { finish(); return; }

        LinearLayout raiz = new LinearLayout(this);
        raiz.setOrientation(LinearLayout.VERTICAL);
        raiz.setBackgroundColor(getColor(R.color.tinta));
        LinearLayout barra = new LinearLayout(this);
        TextView fechar = botao("Fechar", "Fechar e voltar ao Sk8ing");
        fechar.setOnClickListener(v -> finish());
        TextView titulo = new TextView(this);
        titulo.setText(getIntent().getStringExtra("titulo"));
        titulo.setTextColor(0xFFFFFFFF);
        titulo.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        titulo.setSingleLine(true);
        titulo.setEllipsize(TextUtils.TruncateAt.END);
        TextView fora = botao("Abrir fora", "Abrir no aplicativo ou navegador do celular");
        barra.setGravity(Gravity.CENTER_VERTICAL);
        barra.addView(fechar);
        barra.addView(titulo, new LinearLayout.LayoutParams(0, -2, 1));
        barra.addView(fora);
        raiz.addView(barra);
        ProgressBar carga = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        raiz.addView(carga, new LinearLayout.LayoutParams(-1, dp(3)));

        LinearLayout faixa = new LinearLayout(this);
        faixa.setGravity(Gravity.CENTER_VERTICAL);
        faixa.setVisibility(View.GONE);
        TextView estado = new TextView(this);
        estado.setTextColor(0xFFFFFFFF);
        estado.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        estado.setPadding(dp(16), dp(10), dp(8), dp(10));
        estado.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        TextView botaoVoz = botao("", "Ligar ou desligar a narração em português");
        faixa.addView(estado, new LinearLayout.LayoutParams(0, -2, 1));
        faixa.addView(botaoVoz);
        raiz.addView(faixa);

        web = new WebView(this);
        raiz.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        TelaCheia.margens(raiz);
        setContentView(raiz);
        fora.setOnClickListener(v -> {
            String externo = getIntent().getStringExtra("url");
            String atual = web.getUrl();
            // Na página de incorporação do Instagram, o link externo é o reel em si.
            String u = atual == null || !atual.startsWith("http") ? externo : atual;
            MainActivity.abrirFora(this, Uri.parse(u.replaceFirst("(instagram\\.com/reel/[^/]+/)embed/?.*", "$1")
                    .replaceFirst("youtube\\.com/embed/([\\w-]+).*", "youtube.com/watch?v=$1")));
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        telaCheia = new TelaCheia(this) {
            @Override public void onProgressChanged(WebView v, int p) {
                carga.setProgress(p);
                carga.setVisibility(p == 100 ? View.INVISIBLE : View.VISIBLE);
            }
        };
        web.setWebChromeClient(telaCheia);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                finish();
                return true;
            }

            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String e = r.getUrl().getScheme();
                return !"https".equals(e) && !"http".equals(e); // ignora intent:// e afins
            }

            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                String destino = TextUtils.htmlEncode(r.getUrl().toString());
                v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'>"
                        + "<body style='font:17px/1.5 sans-serif;background:#161D2B;color:#fff;padding:32px 24px'>"
                        + "<h2>Não carregou</h2><p>Confere sua internet e tenta de novo.</p>"
                        + "<p><a style='color:#FFD23F;font-weight:bold' href=\"" + destino + "\">Tentar de novo</a></p>",
                        "text/html", "utf-8", null);
            }
        });
        dublagem = new Dublagem(this, web, (texto, temVoz, ligada) -> {
            faixa.setVisibility(texto == null ? View.GONE : View.VISIBLE);
            if (texto != null && !texto.contentEquals(estado.getText())) estado.setText(texto);
            botaoVoz.setVisibility(temVoz ? View.VISIBLE : View.GONE);
            botaoVoz.setText(ligada ? "Desligar voz" : "Ligar voz");
        });
        botaoVoz.setOnClickListener(v -> dublagem.alternarVoz());
        // O player incorporado do YouTube só toca se souber de onde foi aberto.
        java.util.Map<String, String> cab = new java.util.HashMap<>();
        cab.put("Accept-Language", "pt-BR,pt;q=0.9");
        if (inicial.contains("youtube.com/embed/")) cab.put("Referer", "https://" + MainActivity.HOST + "/");
        web.loadUrl(inicial, cab);
    }

    @Override protected void onPause() { if (web != null) { dublagem.pausar(); web.onPause(); } super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) { web.onResume(); dublagem.iniciar(); } }
    @Override protected void onDestroy() { if (web != null) { dublagem.encerrar(); web.destroy(); } super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (telaCheia.sair()) return;
        if (web.canGoBack() && web.getUrl() != null && web.getUrl().startsWith("http")) web.goBack();
        else finish();
    }
}
