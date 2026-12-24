package br.salomao.espacoskate;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.widget.FrameLayout;

/** Dá suporte ao botão de tela cheia dos players de vídeo e cuida das margens do sistema. */
class TelaCheia extends WebChromeClient {
    private final Activity tela;
    private View video;
    private CustomViewCallback retorno;

    TelaCheia(Activity tela) { this.tela = tela; }

    @Override public void onShowCustomView(View v, CustomViewCallback cb) {
        if (video != null) { cb.onCustomViewHidden(); return; }
        video = v;
        retorno = cb;
        v.setBackgroundColor(Color.BLACK);
        ((ViewGroup) tela.getWindow().getDecorView()).addView(v, new FrameLayout.LayoutParams(-1, -1));
        tela.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        tela.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        barras(false);
    }

    @Override public void onHideCustomView() {
        if (video == null) return;
        ((ViewGroup) tela.getWindow().getDecorView()).removeView(video);
        video = null;
        tela.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        tela.getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        barras(true);
        retorno.onCustomViewHidden();
    }

    /** Sai da tela cheia, se estiver nela. */
    boolean sair() {
        if (video == null) return false;
        onHideCustomView();
        return true;
    }

    @SuppressWarnings("deprecation")
    private void barras(boolean mostrar) {
        tela.getWindow().getDecorView().setSystemUiVisibility(mostrar ? 0
                : View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @SuppressWarnings("deprecation")
    static void margens(View raiz) {
        raiz.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets m = i.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(m.left, m.top, m.right, m.bottom);
            } else {
                v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(),
                        i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            }
            return i;
        });
    }
}
