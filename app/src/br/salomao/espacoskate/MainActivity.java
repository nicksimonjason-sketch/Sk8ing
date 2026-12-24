package br.salomao.espacoskate;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.util.AtomicFile;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

public class MainActivity extends Activity {
    // Domínio reservado pelo Android para conteúdo embutido: dá origem https aos players de vídeo.
    private static final String HOST = "appassets.androidplatform.net";
    private static final int EXPORTAR = 1, IMPORTAR = 2;
    private static final int LIMITE_BACKUP = 5 * 1024 * 1024;

    // Só a página do app recebe o token; iframes de terceiros não conseguem usar a ponte.
    private final String token = UUID.randomUUID().toString();
    private WebView web;
    private TelaCheia telaCheia;
    private AtomicFile arquivo;
    private final long aberto = SystemClock.elapsedRealtime();

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        arquivo = new AtomicFile(new File(getFilesDir(), "role.json"));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.tinta));
        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackgroundColor(getColor(R.color.tinta));
        raiz.addView(web, new FrameLayout.LayoutParams(-1, -1));
        TelaCheia.margens(raiz);
        setContentView(raiz);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        telaCheia = new TelaCheia(this);
        web.setWebChromeClient(telaCheia);
        web.setWebViewClient(new Cliente());
        web.addJavascriptInterface(new Ponte(), "Nativo");
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (telaCheia.sair()) return;
        web.evaluateJavascript("window.voltar ? voltar() : false", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    static void abrirFora(Context c, Uri u) {
        String e = u.getScheme();
        if (!"https".equals(e) && !"http".equals(e)) return;
        try {
            c.startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (ActivityNotFoundException x) {
            Toast.makeText(c, "Nenhum aplicativo consegue abrir este link", Toast.LENGTH_LONG).show();
        }
    }

    private static byte[] ler(InputStream in, int limite) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        for (int n; (n = in.read(buf)) > 0; ) {
            out.write(buf, 0, n);
            if (out.size() > limite) throw new IOException("arquivo grande demais");
        }
        return out.toByteArray();
    }

    private class Cliente extends WebViewClient {
        /** Se o Android encerrar o processo da página (falta de memória), recarrega em vez de fechar o app. */
        @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
            if (SystemClock.elapsedRealtime() - aberto > 10000) recreate();
            else { aviso("Não deu pra abrir. Atualize o Android System WebView na Play Store."); finish(); }
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", "");
            try (InputStream in = getAssets().open(p)) {
                byte[] dados = ler(in, Integer.MAX_VALUE);
                if (p.equals("index.html"))
                    dados = new String(dados, StandardCharsets.UTF_8).replace("__TOKEN__", token)
                            .getBytes(StandardCharsets.UTF_8);
                String tipo = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript"
                        : p.endsWith(".css") ? "text/css" : "image/jpeg";
                return new WebResourceResponse(tipo, tipo.startsWith("text") ? "utf-8" : null,
                        new ByteArrayInputStream(dados));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Nao encontrado", null,
                        new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            boolean http = "https".equals(u.getScheme()) || "http".equals(u.getScheme());
            if (!r.isForMainFrame()) return !http;
            if (HOST.equals(u.getHost())) return false;
            abrirFora(MainActivity.this, u);
            return true;
        }
    }

    private class Ponte {
        private boolean ok(String t) { return token.equals(t); }

        @JavascriptInterface public String carregar(String t) {
            if (!ok(t)) return null;
            try {
                return new String(arquivo.readFully(), StandardCharsets.UTF_8);
            } catch (FileNotFoundException e) {
                return "";
            } catch (IOException e) {
                return null;
            }
        }

        @JavascriptInterface public boolean salvar(String t, String json) {
            if (!ok(t)) return false;
            FileOutputStream out = null;
            try {
                out = arquivo.startWrite();
                out.write(json.getBytes(StandardCharsets.UTF_8));
                arquivo.finishWrite(out);
                return true;
            } catch (IOException e) {
                if (out != null) arquivo.failWrite(out);
                return false;
            }
        }

        /** Abre uma página dentro do app. */
        @JavascriptInterface public void navegar(String t, String url, String titulo) {
            if (ok(t)) runOnUiThread(() -> startActivity(new Intent(MainActivity.this, BrowserActivity.class)
                    .putExtra("url", url).putExtra("titulo", titulo)));
        }

        @JavascriptInterface public void fora(String t, String url) {
            if (ok(t)) runOnUiThread(() -> abrirFora(MainActivity.this, Uri.parse(url)));
        }

        @JavascriptInterface public void exportar(String t, String nome) {
            if (ok(t)) escolher(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, nome), EXPORTAR);
        }

        @JavascriptInterface public void importar(String t) {
            if (ok(t)) escolher(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*"), IMPORTAR);
        }

        private void escolher(Intent i, int codigo) {
            runOnUiThread(() -> {
                try {
                    startActivityForResult(i, codigo);
                } catch (ActivityNotFoundException e) {
                    aviso("Este celular não tem um seletor de arquivos");
                }
            });
        }
    }

    private void aviso(String s) { Toast.makeText(this, s, Toast.LENGTH_LONG).show(); }

    @Override protected void onActivityResult(int codigo, int resultado, Intent d) {
        if (resultado != RESULT_OK || d == null || d.getData() == null) return;
        try {
            if (codigo == EXPORTAR) {
                try (OutputStream out = getContentResolver().openOutputStream(d.getData(), "wt")) {
                    out.write(arquivo.readFully());
                }
                aviso("Backup salvo");
            } else if (codigo == IMPORTAR) {
                try (InputStream in = getContentResolver().openInputStream(d.getData())) {
                    String txt = new String(ler(in, LIMITE_BACKUP), StandardCharsets.UTF_8);
                    web.evaluateJavascript("receberBackup(" + JSONObject.quote(txt) + ")", null);
                }
            }
        } catch (Exception e) {
            aviso(codigo == EXPORTAR ? "Não deu pra salvar o backup" : "Não deu pra ler esse arquivo");
        }
    }
}
