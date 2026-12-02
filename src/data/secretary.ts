// Secretary tutorial scripts. VI is the primary language (owner spec);
// EN mirrors it. Each script teaches ONE mechanic at the moment the player
// first reaches it — never before. Pose keys map to emoji faces in the UI.
export type SecretaryPose = 'greeting' | 'explaining' | 'teaching' | 'celebrating' | 'warning' | 'thinking';

export interface SecretaryLine {
  pose: SecretaryPose;
  vi: string;
  en: string;
}

export const SECRETARY_SCRIPTS: Record<string, SecretaryLine[]> = {
  greeting: [
    {
      pose: 'greeting',
      vi: 'Chào sếp! Em là thư ký của công ty. Em sẽ hướng dẫn sếp từng bước, đến đâu dạy đến đó.',
      en: "Hello, boss! I'm your company secretary. I'll guide you step by step, teaching each thing as you reach it.",
    },
    {
      pose: 'explaining',
      vi: 'Công ty mình bắt đầu từ 0 đồng. Phòng Bảo Vệ là phòng đầu tiên — mình cần người trực ở đó.',
      en: 'We start from $0. The Security room is first — it needs someone on duty.',
    },
  ],
  hire: [
    {
      pose: 'teaching',
      vi: 'Bước đầu tiên: thuê Ông Bảo Vệ cho phòng Bảo Vệ. Bấm vào phòng hoặc nút Nhân Sự, chọn Ông Bảo Vệ rồi bấm Xếp Chỗ.',
      en: 'First step: hire the Gate Keeper for Security. Tap the room or the Staff button, pick him, then tap Assign.',
    },
    {
      pose: 'explaining',
      vi: 'Có nhân viên thì phòng mới làm ra tiền và chặn được thanh tra thuế.',
      en: 'With staff on duty, the room earns money and can block tax inspectors.',
    },
  ],
  collect: [
    {
      pose: 'teaching',
      vi: 'Phòng đang làm ra tiền rồi! Tiền tích trong két của phòng — bấm nút Thu Tiền khi két đầy để đưa về quỹ công ty.',
      en: 'The room is earning! Cash piles up in the room vault — tap Collect when it fills to move it to the company fund.',
    },
  ],
  upgrade: [
    {
      pose: 'teaching',
      vi: 'Có tiền rồi thì nâng cấp phòng: bấm nút ×1, ×10 hoặc Tối Đa ở thanh dưới. Phòng cấp cao trả tiền nhiều hơn và nhanh hơn.',
      en: 'Now upgrade the room: use the ×1, ×10 or MAX buttons on the bottom bar. Higher levels pay more, faster.',
    },
    {
      pose: 'explaining',
      vi: 'Nâng cấp đủ và có nhân viên trực thì phòng tiếp theo sẽ mở được.',
      en: 'Upgrade enough with staff on duty and the next room can open.',
    },
  ],
  campaign: [
    {
      pose: 'explaining',
      vi: 'Đây là Chiến Dịch: 30 màn thanh tra thuế của nước này. Thắng màn để nhận vàng, kinh nghiệm và mở khóa nhân vật.',
      en: 'This is the Campaign: 30 tax-inspection stages in this country. Win stages for gold, XP and hero unlocks.',
    },
    {
      pose: 'warning',
      vi: 'Qua đủ 30/30 màn thì nước tiếp theo mới mở. Màn 10 và 20 có trùm nhỏ, màn 30 là trùm lớn — nhớ nâng cấp đội trước khi đánh.',
      en: 'Clear all 30/30 stages to unlock the next country. Stages 10 and 20 have mini-bosses, 30 has the big boss — upgrade your team first.',
    },
  ],
  pack: [
    {
      pose: 'explaining',
      vi: 'Gói thẻ cho ra mảnh ghép, không cho thẳng nhân vật. Gom đủ mảnh + tiền mặt (hoặc ngọc) là mở khóa được nhân vật.',
      en: 'Packs give shards, never full heroes. Collect enough shards plus Cash (or Gems) to unlock a hero.',
    },
    {
      pose: 'teaching',
      vi: 'Nhân vật Anh Hùng chỉ có ở Gói Sự Kiện theo mùa. Mở nhiều gói sự kiện còn nhận thưởng mốc nữa.',
      en: 'Heroic heroes only come from the seasonal Event Pack. Opening many Event Packs also earns milestone rewards.',
    },
  ],
  arena: [
    {
      pose: 'explaining',
      vi: 'Đấu Trường là nơi đấu với văn phòng đối thủ để giành cúp, từ Đồng lên Huyền Thoại.',
      en: 'The Arena is where you battle rival offices for cups, from Bronze to Legend.',
    },
    {
      pose: 'teaching',
      vi: 'Đội hình mạnh và khắc chế đúng vai trò sẽ thắng. Thua cũng không sao — cúp trừ ít thôi.',
      en: 'A strong team with the right role counters wins. Losing is fine — it costs only a few cups.',
    },
  ],
  branch: [
    {
      pose: 'explaining',
      vi: 'Sếp qua đủ 30/30 màn rồi! Nước mới đã mở. Giờ sếp chọn: Bán công ty cũ, hoặc Giữ lại.',
      en: 'You cleared 30/30! The new country is open. Now choose: Sell the old company, or Keep it.',
    },
    {
      pose: 'teaching',
      vi: 'Nếu BÁN: công ty đóng cửa vĩnh viễn. Sếp nhận ⭐ Prestige theo quy mô công ty — Prestige lên bảng xếp hạng tuần và toàn thời gian.',
      en: 'If you SELL: the company closes forever. You earn ⭐ Prestige based on its scale — Prestige feeds the weekly and all-time leaderboards.',
    },
    {
      pose: 'teaching',
      vi: 'Phần thưởng chính khi bán là CHIA TỐC ĐỘ: tốc độ kiếm tiền của công ty bị bán được chia đều cho các công ty còn lại, cộng vào mọi phòng.',
      en: 'The main sale reward is the SPEED-SPLIT: the sold company’s earning speed is split equally among your remaining companies, added to every room.',
    },
    {
      pose: 'explaining',
      vi: 'Bán còn cho Tiền Bảo Hiểm để mua Di Vật, và mảnh nâng cấp đã tiêu được hoàn 100%. Nhân vật, sao, mảnh, ngọc đều giữ nguyên.',
      en: 'Selling also pays Insurance Cash for Relics, and level-up shards are refunded 100%. Heroes, stars, shards and Gems are all kept.',
    },
    {
      pose: 'thinking',
      vi: 'Nếu GIỮ: công ty cũ vẫn chạy, kiếm 50% khi sếp vắng mặt, sếp qua lại quản lý được và bán sau cũng được. Công ty mới luôn bắt đầu lại từ 0 đồng, phòng khóa lại, cấp về 1.',
      en: 'If you KEEP it: the old company keeps running at 50% while you are away, you can switch back anytime and sell later. A new company always starts fresh: $0, rooms re-locked, levels back to 1.',
    },
  ],
  leaderboard: [
    {
      pose: 'explaining',
      vi: 'Đây là bảng xếp hạng Prestige. Mỗi thứ Hai, thưởng tuần được gửi qua thư: hạng 1 nhận 1000 ngọc + khung vàng + danh hiệu Ông Trùm Tuần.',
      en: 'This is the Prestige leaderboard. Every Monday, weekly rewards arrive by mail: rank 1 gets 1000 Gems + a gold frame + the Weekly Tycoon title.',
    },
    {
      pose: 'teaching',
      vi: 'Bán công ty quy mô lớn là cách leo hạng nhanh nhất. Nhớ mở thư để nhận thưởng nhé sếp!',
      en: 'Selling a large-scale company is the fastest way to climb. Remember to open your mail to claim rewards!',
    },
  ],
};

export const SECRETARY_POSE_EMOJI: Record<SecretaryPose, string> = {
  greeting: '👋',
  explaining: '📋',
  teaching: '👩‍🏫',
  celebrating: '🎉',
  warning: '⚠️',
  thinking: '🤔',
};
