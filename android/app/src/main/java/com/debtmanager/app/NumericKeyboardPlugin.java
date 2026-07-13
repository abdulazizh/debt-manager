package com.debtmanager.app;

import android.content.Context;
import android.view.View;
import android.view.inputmethod.InputMethodManager;
import android.text.InputType;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.webkit.WebView;

@CapacitorPlugin(name = "NumericKeyboard")
public class NumericKeyboardPlugin extends Plugin {

    @PluginMethod
    public void show(PluginCall call) {
        String type = call.getString("type", "decimal");

        View webView = getBridge().getWebView();
        if (webView == null) {
            call.reject("WebView not found");
            return;
        }

        int inputType;
        String jsType;
        switch (type) {
            case "integer":
                inputType = InputType.TYPE_CLASS_NUMBER;
                jsType = "number";
                break;
            case "phone":
                inputType = InputType.TYPE_CLASS_PHONE;
                jsType = "tel";
                break;
            case "decimal":
            default:
                inputType = InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL;
                jsType = "number";
                break;
        }

        // Use JavaScript to force the focused input's type and re-trigger keyboard
        String js = "(function() {" +
            "var el = document.activeElement;" +
            "if (el && el.tagName === 'INPUT') {" +
            "  el.blur();" +
            "  el.setAttribute('inputmode', '" + (type.equals("phone") ? "numeric" : "decimal") + "');" +
            "  el.focus();" +
            "}" +
            "})()";

        final WebView wv = (webView instanceof WebView) ? (WebView) webView : null;
        final View wvView = webView;

        getActivity().runOnUiThread(() -> {
            if (wv != null) {
                wv.evaluateJavascript(js, null);
            }
            InputMethodManager imm = (InputMethodManager) getContext().getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.showSoftInput(wvView, InputMethodManager.SHOW_IMPLICIT);
            }
        });

        JSObject result = new JSObject();
        result.put("success", true);
        result.put("type", type);
        call.resolve(result);
    }

    @PluginMethod
    public void hide(PluginCall call) {
        View webView = getBridge().getWebView();
        if (webView != null) {
            final View wv = webView;
            getActivity().runOnUiThread(() -> {
                InputMethodManager imm = (InputMethodManager) getContext().getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm != null) {
                    imm.hideSoftInputFromWindow(wv.getWindowToken(), 0);
                }
            });
        }
        call.resolve();
    }
}
