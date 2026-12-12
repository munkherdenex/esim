import { defineMessages } from '@/i18n/config';
import { getLocale } from '@/i18n/server';

const messages = defineMessages({
  mn: {
    iphoneTitle: 'iPhone дээр суулгах',
    iphoneSteps: [
      'Wi-Fi-д холбогдоно.',
      'Тохиргоо (Settings) → Үүрэн холбоо (Cellular / Mobile Data) → eSIM нэмэх (Add eSIM) дарна.',
      '“QR код ашиглах” сонгоод QR кодыг уншуулна. Өөр төхөөрөмж байхгүй бол “Дэлгэрэнгүй мэдээллийг гараар оруулах” сонгож SM-DP+ хаяг, идэвхжүүлэх кодыг хуулж оруулна.',
      'Шинэ eSIM-ийг “Holbo” эсвэл “Аялал” гэж нэрлээрэй.',
      'Үндсэн дугаараа “Primary”, шинэ eSIM-ийг “Мобайл дата” болгож сонгоно.',
      'Очсон улсдаа: Үүрэн холбоо → Holbo eSIM → “Data Roaming”-ийг асаана.',
    ],
    androidTitle: 'Android дээр суулгах',
    androidSteps: [
      'Wi-Fi-д холбогдоно.',
      'Тохиргоо → Холболт (Connections) → SIM менежер → eSIM нэмэх. Pixel дээр: Сүлжээ ба интернет → SIM → eSIM татах.',
      'QR кодыг уншуулна. Боломжгүй бол “Идэвхжүүлэх код оруулах” сонгоод бүтэн LPA кодыг хуулж оруулна.',
      'Мобайл датаг шинэ eSIM дээр тохируулна.',
      'Очсон улсдаа шинэ eSIM-ийн “Роуминг”-ийг асаана.',
    ],
    tips: [
      'eSIM-ийг устгавал дахин суулгах боломжгүй — устгахгүй байгаарай.',
      'Үндсэн Монгол дугаарынхаа роумингийг унтрааж, илүү төлбөрөөс сэргийлээрэй.',
      'Цэсний нэр утасны загвар, хэлнээс хамаарч өөр байж болно.',
    ],
  },
  en: {
    iphoneTitle: 'Install on iPhone',
    iphoneSteps: [
      'Connect to Wi-Fi.',
      'Go to Settings → Cellular (or Mobile Data) → Add eSIM.',
      'Choose “Use QR Code” and scan the QR code. If you don’t have another device, choose “Enter Details Manually” and paste the SM-DP+ Address and Activation Code.',
      'Label the new eSIM “Holbo” or “Travel”.',
      'Keep your main number as “Primary” and choose the new eSIM for “Cellular Data”.',
      'When you arrive: Cellular → Holbo eSIM → turn on “Data Roaming”.',
    ],
    androidTitle: 'Install on Android',
    androidSteps: [
      'Connect to Wi-Fi.',
      'Go to Settings → Connections → SIM manager → Add eSIM. On a Pixel: Network & internet → SIMs → Download a SIM instead.',
      'Scan the QR code. If you can’t, choose “Enter activation code” and paste the full LPA code.',
      'Set mobile data to use the new eSIM.',
      'When you arrive, turn on “Roaming” for the new eSIM.',
    ],
    tips: [
      'If you delete the eSIM, it cannot be reinstalled — don’t delete it.',
      'Turn off roaming on your main Mongolian number to avoid extra charges.',
      'Menu names may differ depending on your phone model and language.',
    ],
  },
});

function Steps({ title, steps }: { title: string; steps: string[] }) {
  return (
    <div>
      <h3 className="font-bold">{title}</h3>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-[#5c6e63]">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}

export async function InstallSteps() {
  const t = messages[await getLocale()];
  return (
    <div className="card space-y-6 p-5">
      <Steps title={t.iphoneTitle} steps={t.iphoneSteps} />
      <Steps title={t.androidTitle} steps={t.androidSteps} />
      <ul className="space-y-1.5 rounded-xl bg-field p-4 text-xs leading-5 text-muted">
        {t.tips.map((tip) => (
          <li key={tip}>• {tip}</li>
        ))}
      </ul>
    </div>
  );
}
