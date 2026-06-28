package fr.ehosp.app.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.cornerRadius
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.defaultWeight
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONObject

data class EHospWidgetPayload(
    val readiness: Int = 0,
    val healthScore: Int = 0,
    val aiScore: Int = 0,
    val activeProfile: String = "Patient",
    val nextAction: String = "Compléter le dossier",
    val lastSignal: String = "Aucun signal récent",
    val connectedProvider: String = "eHosp",
    val emergencyNumber: String = "15 / 112",
    val plusActive: Boolean = false,
    val languageBridge: String = "Français",
    val hospitalPhrase: String = "Bonjour, voici mon résumé eHosp."
)

private fun readPayload(context: Context): EHospWidgetPayload {
    return try {
        val raw = context.getSharedPreferences("ehosp_widget", Context.MODE_PRIVATE)
            .getString("ehosp.widget.payload", null)
        if (raw.isNullOrBlank()) return EHospWidgetPayload()
        val json = JSONObject(raw)
        EHospWidgetPayload(
            readiness = json.optInt("readiness", 0),
            healthScore = json.optInt("healthScore", 0),
            aiScore = json.optInt("aiScore", 0),
            activeProfile = json.optString("activeProfile", "Patient"),
            nextAction = json.optString("nextAction", "Compléter le dossier"),
            lastSignal = json.optString("lastSignal", "Aucun signal récent"),
            connectedProvider = json.optString("connectedProvider", "eHosp"),
            emergencyNumber = json.optString("emergencyNumber", "15 / 112"),
            plusActive = json.optBoolean("plusActive", false),
            languageBridge = json.optString("languageBridge", "Français"),
            hospitalPhrase = json.optString("hospitalPhrase", "Bonjour, voici mon résumé eHosp.")
        )
    } catch (_: Exception) {
        EHospWidgetPayload()
    }
}

private fun deepLink(path: String): Intent =
    Intent(Intent.ACTION_VIEW, Uri.parse("ehosp-app://$path"))

class EHospHealthWidget : GlanceAppWidget() {
    @Composable
    override fun Content() {
        val payload = readPayload(LocalContext.current)
        Column(
            modifier = GlanceModifier
                .background(ColorProvider(Color.Black))
                .cornerRadius(24.dp)
                .padding(16.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = GlanceModifier.fillMaxWidth()
            ) {
                Column(modifier = GlanceModifier.defaultWeight()) {
                    Text("eHosp", style = TextStyle(color = ColorProvider(Color.White), fontSize = 18.sp, fontWeight = FontWeight.Bold))
                    Text(
                        if (payload.plusActive) "${payload.activeProfile} +" else payload.activeProfile,
                        style = TextStyle(
                            color = ColorProvider(if (payload.plusActive) Color(0xFFD6B35A) else Color.Gray),
                            fontSize = 12.sp,
                            fontWeight = if (payload.plusActive) FontWeight.Bold else FontWeight.Normal
                        )
                    )
                }
                Text("${payload.readiness}%", style = TextStyle(color = ColorProvider(Color.White), fontSize = 30.sp, fontWeight = FontWeight.Bold))
            }

            Text(payload.nextAction, style = TextStyle(color = ColorProvider(Color.White), fontSize = 13.sp))
            Text(payload.languageBridge, style = TextStyle(color = ColorProvider(Color(0xFFD6B35A)), fontSize = 11.sp, fontWeight = FontWeight.Bold))
            Text("Santé ${payload.healthScore}% · IA ${payload.aiScore}%", style = TextStyle(color = ColorProvider(Color.Gray), fontSize = 12.sp))
            Text(payload.lastSignal, style = TextStyle(color = ColorProvider(Color.White), fontSize = 12.sp))
            Text(payload.hospitalPhrase, style = TextStyle(color = ColorProvider(Color.Gray), fontSize = 10.sp))
            Text("Source: ${payload.connectedProvider}", style = TextStyle(color = ColorProvider(Color.Gray), fontSize = 10.sp))

            Row(modifier = GlanceModifier.fillMaxWidth().padding(top = 10.dp)) {
                Text(
                    "Agir",
                    modifier = GlanceModifier
                        .background(ColorProvider(Color.White))
                        .cornerRadius(14.dp)
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                        .clickable(actionStartActivity(deepLink("actions"))),
                    style = TextStyle(color = ColorProvider(Color.Black), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                )
                Spacer(modifier = GlanceModifier.width(8.dp))
                Text(
                    "SOS ${payload.emergencyNumber}",
                    modifier = GlanceModifier
                        .background(ColorProvider(Color(0xFFDC2626)))
                        .cornerRadius(14.dp)
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                        .clickable(actionStartActivity(deepLink("sos"))),
                    style = TextStyle(color = ColorProvider(Color.White), fontSize = 12.sp, fontWeight = FontWeight.Bold)
                )
            }
        }
    }
}

class EHospHealthWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = EHospHealthWidget()
}
