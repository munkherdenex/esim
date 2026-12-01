export const iphoneSteps = [
  'Wi-Fi-д холбогдоно.',
  'Тохиргоо (Settings) → Үүрэн холбоо (Cellular / Mobile Data) → eSIM нэмэх (Add eSIM) дарна.',
  '“QR код ашиглах” сонгоод QR кодыг уншуулна. Өөр төхөөрөмж байхгүй бол “Дэлгэрэнгүй мэдээллийг гараар оруулах” сонгож SM-DP+ хаяг, идэвхжүүлэх кодыг хуулж оруулна.',
  'Шинэ eSIM-ийг “Holbo” эсвэл “Аялал” гэж нэрлээрэй.',
  'Үндсэн дугаараа “Primary”, шинэ eSIM-ийг “Мобайл дата” болгож сонгоно.',
  'Очсон улсдаа: Үүрэн холбоо → Holbo eSIM → “Data Roaming”-ийг асаана.',
];

export const androidSteps = [
  'Wi-Fi-д холбогдоно.',
  'Тохиргоо → Холболт (Connections) → SIM менежер → eSIM нэмэх. Pixel дээр: Сүлжээ ба интернет → SIM → eSIM татах.',
  'QR кодыг уншуулна. Боломжгүй бол “Идэвхжүүлэх код оруулах” сонгоод бүтэн LPA кодыг хуулж оруулна.',
  'Мобайл датаг шинэ eSIM дээр тохируулна.',
  'Очсон улсдаа шинэ eSIM-ийн “Роуминг”-ийг асаана.',
];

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

export function InstallSteps() {
  return (
    <div className="card space-y-6 p-5">
      <Steps title="iPhone дээр суулгах" steps={iphoneSteps} />
      <Steps title="Android дээр суулгах" steps={androidSteps} />
      <ul className="space-y-1.5 rounded-xl bg-field p-4 text-xs leading-5 text-muted">
        <li>• eSIM-ийг устгавал дахин суулгах боломжгүй — устгахгүй байгаарай.</li>
        <li>• Үндсэн Монгол дугаарынхаа роумингийг унтрааж, илүү төлбөрөөс сэргийлээрэй.</li>
        <li>• Цэсний нэр утасны загвар, хэлнээс хамаарч өөр байж болно.</li>
      </ul>
    </div>
  );
}
