import { useMemo, useState, type ElementType } from "react";
import { useNavigate } from "react-router-dom";
import {
  Apple,
  BellRing,
  BookHeart,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  LayoutDashboard,
  ListChecks,
  Music,
  Quote,
  ShieldCheck,
  Soup,
  UserRound,
  WalletCards,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { canUseFeature, type FeaturePermission } from "@/lib/feature-access";
import type { AuthUser } from "@/store/auth.store";
import { getAvailableGuideModuleIds } from "./user-guide-access";

type GuideVisual =
  | "navigation"
  | "lunchMenu"
  | "lunchDishes"
  | "lunchCart"
  | "lunchReview"
  | "lunchPayment"
  | "lunchHistory"
  | "todo"
  | "schedule"
  | "fitness"
  | "health"
  | "finance"
  | "music"
  | "assistant"
  | "notifications"
  | "profile"
  | "admin";

type GuideStep = {
  title: string;
  description: string;
  action: string;
  visual: GuideVisual;
  focusLabel: string;
  route?: string;
};

type GuideModule = {
  id: string;
  title: string;
  summary: string;
  icon: ElementType;
  feature?: FeaturePermission;
  adminOnly?: boolean;
  steps: GuideStep[];
};

const guideModules: GuideModule[] = [
  {
    id: "overview",
    title: "Bắt đầu với AnCai",
    summary: "Nhận biết menu, quyền và màn hình tổng quan.",
    icon: LayoutDashboard,
    steps: [
      {
        title: "Chọn chức năng từ menu hai cột",
        description:
          "Cột biểu tượng bên trái là các nhóm chức năng; bảng bên cạnh liệt kê trang trong nhóm đang chọn. Ô tìm kiếm của bảng nhận cả chữ không dấu, ví dụ \"dat com\" hay \"lich hen\". Menu chỉ hiện module tài khoản đã được cấp; thiếu mục cần dùng thì gửi yêu cầu cho quản trị viên.",
        action: "Chọn nhóm ở cột trái, rồi chọn trang hoặc gõ tên chức năng vào ô tìm kiếm.",
        visual: "navigation",
        focusLabel: "Nhóm & trang",
        route: "/dashboard",
      },
      {
        title: "Xem trang Hôm nay",
        description:
          "Tổng quan gồm câu nói hôm nay (nếu được cấp) ngay dưới lời chào và các khối riêng: việc cần làm, thói quen, bữa ăn, buổi tập, chi tiêu. Mỗi khối tải độc lập, một khối lỗi không làm trống cả trang. Khối chưa có dữ liệu sẽ gợi ý bước tiếp theo.",
        action: "Nhấn vào khối để mở chức năng liên quan; khối báo lỗi có nút Thử lại.",
        visual: "health",
        focusLabel: "Các khối hôm nay",
        route: "/dashboard",
      },
      {
        title: "Ghi nhanh và tìm nhanh",
        description:
          "Nút Ghi nhanh trên thanh tiêu đề (phím tắt Alt+N) cho phép thêm việc cần làm, bữa ăn, giao dịch, cân nặng hoặc nhật ký mà không rời trang đang xem. Ctrl+K mở ô tìm nhanh: đi tới chức năng, hoặc tìm việc cần làm, giao dịch, bài nhật ký, thực phẩm, bài tập theo từ khóa.",
        action: "Nhấn Alt+N để ghi nhanh; nhấn Ctrl+K, gõ từ khóa rồi Enter để mở kết quả.",
        visual: "navigation",
        focusLabel: "Ghi nhanh · Ctrl K",
        route: "/dashboard",
      },
      {
        title: "Đổi giao diện sáng hoặc tối",
        description:
          "Nút mặt trăng/mặt trời ở cuối cột biểu tượng đổi nhanh giữa hai giao diện. Trong Hồ sơ còn có lựa chọn Theo thiết bị để tự đổi theo điện thoại hoặc máy tính. Lựa chọn được lưu riêng trên từng trình duyệt; bản in luôn dùng nền sáng.",
        action: "Nhấn nút mặt trăng, hoặc mở Hồ sơ → Giao diện để chọn Sáng, Tối, Theo thiết bị.",
        visual: "profile",
        focusLabel: "Sáng · Tối",
        route: "/profile",
      },
      {
        title: "Xem tất cả mục tiêu một chỗ",
        description:
          "Trang Tổng hợp mục tiêu gom mục tiêu tập luyện, cơ thể và tiết kiệm mà tài khoản được dùng, kèm phần trăm tiến độ. Mục quá hạn và sắp đến hạn (trong 14 ngày) xếp lên trước. Mục tiêu chưa có lần ghi nhận nào hiện dấu gạch, không tính là 0%.",
        action: "Mở Cá nhân → Tổng hợp mục tiêu; nhấn Mở trang để thêm, sửa hoặc ghi nhận.",
        visual: "health",
        focusLabel: "Tổng hợp mục tiêu",
        route: "/goals",
      },
      {
        title: "Cài AnCai như một ứng dụng",
        description:
          "Trên Chrome, Edge hoặc Safari, bạn có thể cài AnCai lên màn hình chính hoặc thanh tác vụ để mở trong cửa sổ riêng. Dữ liệu vẫn lấy trực tiếp từ máy chủ, cần có mạng.",
        action: "Dùng biểu tượng Cài đặt trên thanh địa chỉ, hoặc menu trình duyệt → Thêm vào màn hình chính.",
        visual: "navigation",
        focusLabel: "Cài ứng dụng",
      },
    ],
  },
  {
    id: "lunch",
    title: "Đặt cơm",
    summary: "Chọn menu, tạo nhiều phần và theo dõi quỹ/công nợ.",
    icon: Soup,
    feature: "lunchEnabled",
    steps: [
      {
        title: "Chọn đúng menu và người nhận",
        description:
          "Nếu hôm nay có nhiều quán, hãy chọn menu trước. Mỗi phần có thể đặt cho bạn hoặc đồng nghiệp; người nhận là người bị trừ quỹ hoặc ghi công nợ.",
        action: "Kiểm tra tên menu và người nhận trước khi chọn món.",
        visual: "lunchMenu",
        focusLabel: "Menu & người nhận",
        route: "/lunch",
      },
      {
        title: "Chọn đủ món cho từng phần",
        description:
          "Cơm thường cần đúng 2 món phía trên dấu + và có thể chọn trùng món. Món đơn chỉ chọn 1 món phía dưới dấu +. Món thêm được cộng đúng theo giá niêm yết.",
        action: "Chọn món rồi nhấn “Thêm phần vào giỏ”.",
        visual: "lunchDishes",
        focusLabel: "Vùng chọn món",
        route: "/lunch",
      },
      {
        title: "Kiểm tra giỏ và xác nhận",
        description:
          "Bạn có thể thêm nhiều phần rồi đặt cùng lúc. Thiếu quỹ không chặn đặt món; hệ thống dùng quỹ còn lại trước và ghi phần thiếu vào công nợ của người nhận.",
        action: "Đọc lại người nhận, món, món thêm và tổng tiền trước khi đặt.",
        visual: "lunchCart",
        focusLabel: "Giỏ đặt cơm",
        route: "/lunch",
      },
      {
        title: "Đánh giá món đã ăn",
        description:
          "Chỉ người nhận phần ăn mới có thể đánh giá món trong đơn của mình. Mở Lịch sử, chọn Đánh giá, chấm sao và ghi nhận xét để đồng nghiệp tham khảo ở những menu sau.",
        action: "Vào Lịch sử → chọn đơn của bạn → Đánh giá món → lưu số sao và nhận xét.",
        visual: "lunchReview",
        focusLabel: "Nút Đánh giá món",
        route: "/lunch?tab=history",
      },
      {
        title: "Nạp quỹ hoặc thanh toán công nợ",
        description:
          "Mở tab Thanh toán, chọn đúng luồng Nạp quỹ hoặc Thanh toán nợ, nhập số tiền rồi quét QR/chuyển khoản ngoài ngân hàng. Yêu cầu chỉ làm thay đổi số dư sau khi admin kiểm tra và phê duyệt.",
        action: "Chọn loại thanh toán, kiểm tra QR và số tiền, gửi yêu cầu rồi chờ admin duyệt.",
        visual: "lunchPayment",
        focusLabel: "Loại thanh toán & QR",
        route: "/lunch?tab=payment",
      },
      {
        title: "Đối soát lịch sử đơn và sổ quỹ",
        description:
          "Tab Lịch sử lưu món, người nhận và trạng thái từng phần. Tab Sổ quỹ lưu mọi lần nạp, trừ, hoàn hoặc điều chỉnh cùng số dư sau giao dịch.",
        action: "Dùng Lịch sử để kiểm tra đơn; dùng Sổ quỹ để kiểm tra biến động tiền.",
        visual: "lunchHistory",
        focusLabel: "Lịch sử & Sổ quỹ",
        route: "/lunch?tab=history",
      },
    ],
  },
  {
    id: "todos",
    title: "Việc cần làm",
    summary: "Tạo việc, hạn chót, checklist, thói quen và phiên tập trung.",
    icon: ListChecks,
    feature: "todoEnabled",
    steps: [
      {
        title: "Tạo việc với thời gian rõ ràng",
        description:
          "Ngày bắt đầu, hạn chót, thời lượng dự kiến và giờ nhắc là các giá trị độc lập. Điền đúng giúp các bộ lọc Hôm nay, Quá hạn, Sắp tới phân loại chính xác. Khi mở trang, danh sách mặc định lọc Chưa hoàn thành để bạn thấy ngay việc còn tồn. Ô Tìm việc theo tên nhận cả chữ không dấu; nếu bộ lọc đang ẩn việc cần tìm, nhấn Tìm trong tất cả công việc.",
        action: "Nhập nội dung, thời gian, danh mục rồi lưu việc.",
        visual: "todo",
        focusLabel: "Thông tin thời gian",
        route: "/todos",
      },
      {
        title: "Theo dõi việc lặp lại và việc con",
        description:
          "Checklist giúp chia nhỏ công việc. Khi hoàn thành một việc lặp lại, lần hiện tại vẫn được lưu và hệ thống tạo lần kế tiếp theo quy tắc đã chọn.",
        action: "Đánh dấu từng việc con, sau đó hoàn thành hoặc bỏ qua lần này. Lỡ tay hoàn thành thì nhấn Hoàn tác trên thông báo (không áp dụng việc lặp lại).",
        visual: "todo",
        focusLabel: "Checklist tiến độ",
        route: "/todos",
      },
      {
        title: "Duy trì thói quen hằng ngày",
        description:
          "Thói quen dành cho việc nhỏ lặp lại mỗi ngày như uống nước, đọc sách. Bảng nhiệt và chuỗi ngày liên tiếp cho thấy bạn giữ nhịp đều đến đâu.",
        action: "Mở tab Thói quen, tạo thói quen rồi đánh dấu mỗi ngày đã làm. Ghi nhầm thì mở lịch sử của thói quen và nhấn Xóa ở ngày đó.",
        visual: "todo",
        focusLabel: "Chuỗi ngày",
        route: "/habits",
      },
      {
        title: "Làm việc theo phiên tập trung",
        description:
          "Chọn một việc cần làm hoặc đặt tên phiên, chọn Tập trung/Nghỉ và số phút. Phiên có thể tạm dừng, kết thúc hoặc hủy; lịch sử lưu thời gian thực tế. Có thể bật nhắc khi hết giờ nếu trình duyệt cho phép.",
        action: "Nhấn Tập trung ngay trên việc đang làm, hoặc mở tab Tập trung, chọn việc và thời lượng rồi nhấn Bắt đầu. Kết thúc phiên không tự đánh dấu việc hoàn thành.",
        visual: "todo",
        focusLabel: "Đồng hồ tập trung",
        route: "/focus",
      },
    ],
  },
  {
    id: "schedule",
    title: "Thời khóa biểu",
    summary: "Xem lịch ngày/tuần/tháng và lịch hẹn.",
    icon: CalendarDays,
    feature: "scheduleEnabled",
    steps: [
      {
        title: "Chọn góc nhìn phù hợp",
        description:
          "Lịch hiển thị cả sự kiện và việc cần làm có thời gian. Chế độ Ngày phù hợp để theo giờ, Tuần/Tháng để cân đối lịch, Danh sách để rà soát nhanh.",
        action: "Đổi chế độ xem và dùng nút trước/sau để chuyển mốc thời gian.",
        visual: "schedule",
        focusLabel: "Bộ chọn chế độ",
        route: "/schedule",
      },
      {
        title: "Tạo sự kiện, không tạo trùng Todo",
        description:
          "Thời khóa biểu quản lý cuộc hẹn/sự kiện. Việc cần làm có giờ sẽ tự xuất hiện trên lịch, nên không cần tạo lại thành sự kiện. Nếu khung giờ trùng sự kiện, việc cần làm hoặc buổi tập đã lên kế hoạch, trang sẽ cảnh báo; bạn vẫn lưu được nếu đó là chủ ý.",
        action: "Nhấn tạo sự kiện, đặt giờ bắt đầu/kết thúc và nhắc trước.",
        visual: "schedule",
        focusLabel: "Sự kiện trên lịch",
        route: "/schedule",
      },
      {
        title: "Lưu ngày cần nhớ",
        description:
          "Sinh nhật, ngày giỗ, kỷ niệm và hạn giấy tờ có trang riêng, tính được theo dương lịch hoặc âm lịch. Bạn được nhắc lúc 7:00 theo các mốc đã chọn; ngày cần nhớ cũng hiện trên lịch.",
        action: "Mở Ngày cần nhớ, nhấn Thêm ngày, chọn loại, lịch và mốc nhắc.",
        visual: "schedule",
        focusLabel: "Ngày cần nhớ",
        route: "/important-dates",
      },
    ],
  },
  {
    id: "fitness",
    title: "Rèn luyện",
    summary: "Kho bài tập, giáo án và ghi nhận buổi tập.",
    icon: Dumbbell,
    feature: "fitnessEnabled",
    steps: [
      {
        title: "Chọn bài tập có đủ hướng dẫn",
        description:
          "Kho bài tập cho biết nhóm cơ, dụng cụ, mô tả và ảnh minh họa. Bài do người dùng thêm cần quản trị viên duyệt trước khi dùng chung.",
        action: "Mở bài tập để đọc kỹ kỹ thuật và ảnh trước khi đưa vào giáo án.",
        visual: "fitness",
        focusLabel: "Chi tiết bài tập",
        route: "/exercises",
      },
      {
        title: "Tạo giáo án theo từng ngày",
        description:
          "Mỗi ngày tập có danh sách bài, số hiệp, lần lặp, mức tạ và RIR. Ảnh cùng ghi chú kỹ thuật giúp bạn kiểm tra đúng bài trước khi lưu.",
        action: "Nhấn Tạo giáo án, thêm ngày, chọn bài và đặt mục tiêu cho từng bài.",
        visual: "fitness",
        focusLabel: "Mục tiêu bài tập",
        route: "/workout-plans",
      },
      {
        title: "Ghi lại buổi tập thực tế",
        description:
          "Dữ liệu thực tế có thể khác giáo án. Hãy ghi từng hiệp đã hoàn thành để lịch sử, thành tích và báo cáo phản ánh đúng tiến độ. Muốn tập lại một buổi cũ, nhấn Lặp lại trong lịch sử: hệ thống mở buổi mới với cùng bài và mức tạ để bạn chỉnh trước khi lưu.",
        action: "Bắt đầu buổi tập (hoặc Lặp lại buổi cũ), cập nhật từng hiệp rồi hoàn thành buổi.",
        visual: "fitness",
        focusLabel: "Hiệp đang tập",
        route: "/workouts",
      },
    ],
  },
  {
    id: "health",
    title: "Sức khỏe & dinh dưỡng",
    summary: "Nhật ký ăn, chỉ số cơ thể và báo cáo tuần.",
    icon: Apple,
    feature: "healthEnabled",
    steps: [
      {
        title: "Ghi đúng lượng thực phẩm",
        description:
          "Chọn khẩu phần, gram hoặc ml. Gram/ml chỉ chính xác khi thực phẩm có khối lượng khẩu phần. Món tự thêm phải được duyệt trước khi dùng chung. Ăn giống hôm trước thì dùng Sao chép bữa từ ngày trước, rồi sửa lại số lượng nếu cần.",
        action: "Thêm món (hoặc sao chép bữa cũ) vào đúng bữa, nhập số lượng và kiểm tra dinh dưỡng.",
        visual: "health",
        focusLabel: "Bữa ăn & số lượng",
        route: "/nutrition",
      },
      {
        title: "Xác nhận chất lượng nhật ký",
        description:
          "Ngày có món ăn mặc định là Chưa đủ. Chỉ ngày đã xác nhận Hoàn tất hoặc Nhịn ăn mới được dùng cho điểm sức khỏe, thành tích và khuyến nghị.",
        action: "Cuối ngày, rà soát các bữa rồi xác nhận trạng thái nhật ký.",
        visual: "health",
        focusLabel: "Trạng thái ngày",
        route: "/nutrition",
      },
      {
        title: "Uống thuốc đúng giờ",
        description:
          "Lưu thuốc hoặc vitamin kèm giờ uống, ngày trong tuần và số còn lại. Đến giờ bạn được nhắc; mỗi lần ghi Đã uống, số còn lại tự trừ và trang báo khi sắp hết. Thuốc chỉ dùng khi cần thì chọn Khi cần, không có nhắc.",
        action: "Mở Thuốc & vitamin, nhấn Thêm thuốc, rồi ghi Đã uống hoặc Bỏ qua cho từng cữ.",
        visual: "health",
        focusLabel: "Cữ thuốc hôm nay",
        route: "/medicines",
      },
      {
        title: "Đọc xu hướng thay vì một con số",
        description:
          "Chỉ số cơ thể và báo cáo tuần cần dữ liệu đều đặn. Chỉ cân nặng là bắt buộc, vòng nào không đo thì bỏ trống. Ảnh chụp bằng điện thoại được tự thu nhỏ khi tải lên. Dữ liệu thiếu sẽ được ghi là chưa đủ, không bị hiểu nhầm thành lượng tiêu thụ bằng 0. Nhật ký ăn của ngày đang xem và chỉ số cơ thể đều có nút Xuất CSV để lưu hoặc mở bằng Excel.",
        action: "Cập nhật chỉ số định kỳ, xem mức độ tin cậy trong báo cáo và xuất CSV khi cần.",
        visual: "health",
        focusLabel: "Xu hướng & độ tin cậy",
        route: "/health",
      },
    ],
  },
  {
    id: "quotes",
    title: "Câu nói yêu thích",
    summary: "Lưu lại câu nói đáng nhớ và nhận một gợi ý mỗi ngày.",
    icon: Quote,
    feature: "quoteEnabled",
    steps: [
      {
        title: "Lưu câu nói kèm nguồn",
        description:
          "Ghi nội dung, tác giả, nguồn và thẻ để dễ tìm lại. Hệ thống sẽ cảnh báo nếu câu tương tự đã tồn tại trong kho cá nhân.",
        action: "Mở Kho câu nói, nhập nội dung rồi lưu.",
        visual: "profile",
        focusLabel: "Kho câu nói",
        route: "/quotes",
      },
      {
        title: "Xem câu nói ngẫu nhiên hằng ngày",
        description:
          "Câu nói hôm nay hiện ngay dưới lời chào ở trang Tổng quan, khi tài khoản được cấp quyền. Web và app hiện cùng một câu trong ngày; các câu hợp lệ được luân phiên và không lặp lại trước khi hết danh sách.",
        action: "Bật tùy chọn hiển thị hằng ngày cho những câu bạn muốn luân phiên.",
        visual: "navigation",
        focusLabel: "Câu nói hôm nay",
        route: "/dashboard",
      },
    ],
  },
  {
    id: "journal",
    title: "Nhật ký cá nhân",
    summary: "Viết theo câu hỏi mỗi ngày hoặc ghi lại suy nghĩ theo cách riêng của bạn.",
    icon: BookHeart,
    feature: "journalEnabled",
    steps: [
      {
        title: "Trả lời câu hỏi hôm nay",
        description: "Mỗi ngày hệ thống giữ ổn định một câu hỏi. Bạn có thể chọn cảm xúc, viết câu trả lời hoặc đổi sang câu khác; câu đã bỏ qua không lặp lại trong cùng chu kỳ.",
        action: "Mở Nhật ký, chọn Hôm nay, viết câu trả lời rồi nhấn Lưu nhật ký.",
        visual: "navigation",
        focusLabel: "Nhật ký hôm nay",
        route: "/journal",
      },
      {
        title: "Viết tự do và tìm lại",
        description: "Bài viết tự do mới có sẵn 4 đề mục gợi ý: biết ơn, niềm vui, điều chưa ổn và điều muốn cải thiện. Bạn có thể sửa hoặc xóa các đề mục này. Tiêu đề và cảm xúc không bắt buộc. Lịch sử chỉ thuộc tài khoản của bạn và hỗ trợ tìm kiếm, chỉnh sửa hoặc xóa.",
        action: "Nhấn Viết tự do hoặc mở tab Lịch sử để quản lý các trang đã lưu.",
        visual: "navigation",
        focusLabel: "Viết tự do & Lịch sử",
        route: "/journal",
      },
    ],
  },
  {
    id: "finance",
    title: "Tài chính cá nhân",
    summary: "Ghi thu chi, lập ngân sách và chuẩn bị khoản định kỳ.",
    icon: WalletCards,
    feature: "financeEnabled",
    steps: [
      {
        title: "Tạo tài khoản và ghi giao dịch",
        description:
          "Bắt đầu bằng tiền mặt, ngân hàng hoặc ví điện tử. Số dư đầu không được tính là thu nhập. Khi ghi giao dịch, luôn nhập số tiền dương rồi chọn Thu, Chi hoặc Chuyển khoản. Khoản chi lặp lại (cà phê, gửi xe) dùng nút Sao chép sang hôm nay trên giao dịch cũ; danh sách đang lọc có thể Xuất CSV.",
        action: "Tạo ít nhất một tài khoản, sau đó nhấn Ghi giao dịch (hoặc sao chép giao dịch cũ) và chọn đúng loại.",
        visual: "finance",
        focusLabel: "Tài khoản & giao dịch",
        route: "/finance",
      },
      {
        title: "Phân loại đúng tính chất khoản chi",
        description:
          "Danh mục cho biết tiền đi đâu; tính chất cho biết mức độ ưu tiên. Hãy phân biệt bắt buộc cố định, thiết yếu biến động, khoản phải chuẩn bị, tiết kiệm và chi tùy ý để số tiền linh hoạt phản ánh đúng thực tế.",
        action: "Kiểm tra tính chất mặc định của danh mục và đổi lại ngay trên từng giao dịch khi cần.",
        visual: "finance",
        focusLabel: "5 nhóm khoản chi",
        route: "/finance",
      },
      {
        title: "Theo dõi ngân sách và khoản định kỳ",
        description:
          "Ngân sách cảnh báo ở 80% và 100%. Khoản định kỳ chỉ tạo lời nhắc; hệ thống không tự ghi giao dịch hay tự chuyển tiền. Bạn phải xác nhận Đã thanh toán, Đã nhận hoặc Đã chuyển.",
        action: "Đặt hạn mức theo tháng, khai báo ngày đến hạn và chỉ xác nhận sau khi giao dịch thật đã xảy ra.",
        visual: "finance",
        focusLabel: "Ngân sách & định kỳ",
        route: "/finance",
      },
    ],
  },
  {
    id: "music",
    title: "Âm nhạc",
    summary: "Luyện ghi-ta, sáo trúc C5 mỗi ngày 15–20 phút cho người mới.",
    icon: Music,
    steps: [
      {
        title: "Tập theo bài hôm nay",
        description:
          "Trang Luyện tập hôm nay chia buổi 15–20 phút thành từng bước có đồng hồ riêng. Sau khi tập, ghi lại nhạc cụ, số phút và BPM để theo dõi chuỗi ngày, biểu đồ 7 ngày và BPM tốt nhất. Từ lịch sử có thể ghi lại buổi tương tự (mở form để sửa trước khi lưu), xóa hoặc Xuất CSV.",
        action: "Mở Âm nhạc, chọn ghi-ta hoặc sáo, làm theo từng bước rồi nhấn ghi buổi tập.",
        visual: "music",
        focusLabel: "Bước tập & đồng hồ",
        route: "/music",
      },
      {
        title: "Học hợp âm và thế bấm",
        description:
          "Tab Ghi-ta có hợp âm cơ bản, bài tập ngón, đổi hợp âm trong một phút và tiết tấu chạy theo máy đếm nhịp. Tab Sáo trúc C5 có thế bấm sáo Đô 6 lỗ, ngân dài, thang âm và đọc nốt. Cả hai tab có Kho bài hát Việt: tìm bài (gõ không dấu được) rồi mở nguồn hợp âm hoặc bản nhạc bên ngoài.",
        action: "Chọn tab nhạc cụ, xem hình thế bấm rồi tập chậm cùng máy đếm nhịp.",
        visual: "music",
        focusLabel: "Hợp âm · thế bấm",
        route: "/music/guitar",
      },
      {
        title: "Đếm nhịp và lên dây bằng micro",
        description:
          "Máy đếm nhịp từ 40 đến 208 BPM, có gõ nhịp để lấy tốc độ bài hát. Lên dây và kiểm tra cao độ cần cho phép micro; âm thanh được xử lý ngay trên máy, không gửi lên máy chủ. Micro và âm thanh tự tắt khi rời trang.",
        action: "Mở Đếm nhịp & lên dây, cho phép micro, gảy hoặc thổi từng nốt và chỉnh đến khi kim về giữa.",
        visual: "music",
        focusLabel: "Kim cao độ",
        route: "/music/tools",
      },
    ],
  },
  {
    id: "assistant",
    title: "Trợ lý AnCai PT",
    summary: "Hỏi đáp và yêu cầu hỗ trợ trong phạm vi được cấp.",
    icon: Bot,
    feature: "chatbotEnabled",
    steps: [
      {
        title: "Mô tả mục tiêu đủ rõ",
        description:
          "Nêu mục tiêu, thời gian, hạn chế và dữ liệu liên quan. Trợ lý dùng thông tin AnCai để gợi ý nhưng không thay thế bác sĩ hoặc chuyên gia dinh dưỡng.",
        action: "Mở AnCai PT ở góc màn hình và gửi một yêu cầu cụ thể.",
        visual: "assistant",
        focusLabel: "Nội dung trao đổi",
      },
      {
        title: "Kiểm tra trước khi xác nhận hành động",
        description:
          "Khi trợ lý đề xuất tạo buổi tập, bữa ăn hoặc đặt món, hãy đọc lại nội dung và xác nhận. Bạn vẫn chịu trách nhiệm với lựa chọn cuối cùng.",
        action: "Đối chiếu ngày, số lượng và người nhận trước khi đồng ý.",
        visual: "assistant",
        focusLabel: "Nút xác nhận",
      },
    ],
  },
  {
    id: "notifications",
    title: "Thông báo",
    summary: "Theo dõi cập nhật và mở đúng nội dung cần xử lý.",
    icon: BellRing,
    steps: [
      {
        title: "Mở trung tâm thông báo",
        description:
          "Biểu tượng chuông hiển thị số tin chưa đọc. Thông báo có thể dẫn tới menu mới, thanh toán, lời nhắc, yêu cầu quyền hoặc nội dung quản trị.",
        action: "Nhấn chuông, đọc nội dung rồi mở liên kết đi kèm nếu có.",
        visual: "notifications",
        focusLabel: "Chuông thông báo",
      },
      {
        title: "Kiểm soát email và thông báo thiết bị",
        description:
          "Trong Hồ sơ, bạn bật/tắt email thông thường và Thông báo đẩy. Thông báo đẩy hiện trên thiết bị cả khi đã đóng trang; bật riêng cho từng trình duyệt, còn loại thông báo muốn nhận áp dụng cho mọi thiết bị. Trên iPhone/iPad cần thêm AnCai vào màn hình chính trước. OTP quên mật khẩu vẫn được gửi qua email vì đây là thông báo bảo mật.",
        action: "Mở Hồ sơ → Thông báo đẩy, nhấn Bật, cho phép trên trình duyệt rồi nhấn Gửi thử.",
        visual: "profile",
        focusLabel: "Tùy chọn nhận tin",
        route: "/profile",
      },
    ],
  },
  {
    id: "profile",
    title: "Hồ sơ cá nhân",
    summary: "Cập nhật thông tin, đổi mật khẩu và kiểm tra quyền tài khoản.",
    icon: UserRound,
    steps: [
      {
        title: "Kiểm tra quyền đang được cấp",
        description:
          "Hồ sơ cho biết tài khoản được dùng những module nào: Đặt cơm, Rèn luyện, Sức khỏe, Việc cần làm, Thời khóa biểu, Câu nói, Tài chính, Nhật ký và Chatbot. Âm nhạc mở cho mọi tài khoản. Các nhãn quyền ở đầu hướng dẫn này cũng cho biết nhanh tình trạng đó.",
        action: "Mở hồ sơ và liên hệ quản trị viên nếu quyền chưa đúng nhu cầu.",
        visual: "profile",
        focusLabel: "Danh sách quyền",
        route: "/profile",
      },
      {
        title: "Đổi mật khẩu khi cần",
        description:
          "Bạn có thể tự đổi mật khẩu bất cứ lúc nào, không cần chờ quản trị viên. Nên đổi ngay nếu nghi ngờ người khác biết mật khẩu.",
        action: "Mở Hồ sơ → Đổi mật khẩu, hoặc gõ \"đổi mật khẩu\" vào Ctrl+K.",
        visual: "profile",
        focusLabel: "Đổi mật khẩu",
        route: "/change-password",
      },
    ],
  },
  {
    id: "admin",
    title: "Quản trị hệ thống",
    summary: "Tài khoản, menu cơm và thông báo công ty.",
    icon: ShieldCheck,
    adminOnly: true,
    steps: [
      {
        title: "Cấp quyền theo đúng nhu cầu",
        description:
          "Tài khoản mới có các module cá nhân, riêng Đặt cơm mặc định tắt. Admin có thể chỉnh từng quyền, khóa tài khoản hoặc đổi vai trò; mọi API vẫn kiểm tra quyền ở backend.",
        action: "Tìm đúng người dùng, kiểm tra trạng thái rồi lưu các quyền cần cấp.",
        visual: "admin",
        focusLabel: "Công tắc phân quyền",
        route: "/admin/users",
      },
      {
        title: "Điều phối menu cơm hằng ngày",
        description:
          "Import menu, kiểm tra món/giá/ảnh, mở nhận đơn, gửi thông báo, tổng hợp và chốt. Nếu nhập sai, chỉnh hoặc xóa menu trước khi có đơn liên quan.",
        action: "Kiểm tra ngày, quán, giờ chốt và danh sách món trước khi thông báo.",
        visual: "lunchMenu",
        focusLabel: "Quy trình menu",
        route: "/admin/lunch",
      },
      {
        title: "Gửi thông báo đúng đối tượng",
        description:
          "Thông báo cá nhân hoặc nhạy cảm nên chọn người nhận cụ thể. Chỉ dùng gửi toàn bộ khi nội dung thật sự áp dụng cho mọi tài khoản đang hoạt động.",
        action: "Chọn đối tượng, xem lại nội dung và thời điểm trước khi gửi.",
        visual: "admin",
        focusLabel: "Nhóm người nhận",
        route: "/admin/notifications",
      },
    ],
  },
];

const permissionLabels: Array<{ feature: FeaturePermission; label: string }> = [
  { feature: "lunchEnabled", label: "Đặt cơm" },
  { feature: "fitnessEnabled", label: "Rèn luyện" },
  { feature: "healthEnabled", label: "Sức khỏe" },
  { feature: "todoEnabled", label: "Việc cần làm" },
  { feature: "scheduleEnabled", label: "Thời khóa biểu" },
  { feature: "quoteEnabled", label: "Câu nói" },
  { feature: "financeEnabled", label: "Tài chính" },
  { feature: "journalEnabled", label: "Nhật ký" },
  { feature: "chatbotEnabled", label: "Chatbot" },
];

export function UserGuideDialog({
  open,
  onOpenChange,
  user,
  isAdmin,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AuthUser | null;
  isAdmin: boolean;
}) {
  const navigate = useNavigate();
  const availableModules = useMemo(() => {
    const ids = new Set(getAvailableGuideModuleIds(user, isAdmin));
    return guideModules.filter((module) => ids.has(module.id));
  }, [isAdmin, user]);
  const [selectedId, setSelectedId] = useState("overview");
  const [stepIndex, setStepIndex] = useState(0);
  const selectedModule =
    availableModules.find((module) => module.id === selectedId) ?? availableModules[0];
  const step = selectedModule.steps[Math.min(stepIndex, selectedModule.steps.length - 1)];

  const selectModule = (id: string) => {
    setSelectedId(id);
    setStepIndex(0);
  };

  const openFeature = () => {
    if (!step.route) return;
    onOpenChange(false);
    navigate(step.route);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(92vh,820px)] gap-0 overflow-hidden p-0 sm:max-w-[min(1100px,calc(100vw-2rem))] sm:p-0">
        <DialogHeader className="border-b bg-gradient-to-r from-emerald-50 via-card to-teal-50 px-5 py-5 pr-14 sm:px-7">
          <DialogTitle className="text-xl font-bold text-[#0c2821]">Hướng dẫn sử dụng AnCai</DialogTitle>
          <DialogDescription>
            Nội dung bên dưới được cá nhân hóa theo quyền hiện có của tài khoản.
          </DialogDescription>
          <div className="mt-1 flex flex-wrap gap-1.5" aria-label="Quyền module hiện tại">
            {permissionLabels.map(({ feature, label }) => {
              const enabled = canUseFeature(user, feature);
              return (
                <span
                  key={feature}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.68rem] font-semibold",
                    enabled
                      ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                      : "border-slate-200 bg-card/75 text-slate-500",
                  ].join(" ")}
                >
                  <span className={`size-1.5 rounded-full ${enabled ? "bg-emerald-600" : "bg-slate-300"}`} />
                  {label}: {enabled ? "Được dùng" : "Chưa cấp"}
                </span>
              );
            })}
            {isAdmin && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-100 px-2.5 py-1 text-[0.68rem] font-semibold text-amber-900">
                <ShieldCheck className="size-3" /> Admin có toàn quyền
              </span>
            )}
          </div>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 md:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="max-h-44 overflow-x-auto border-b bg-slate-50/80 p-3 md:max-h-none md:overflow-y-auto md:border-b-0 md:border-r md:p-4">
            <div className="flex gap-2 md:flex-col">
              {availableModules.map((module) => {
                const Icon = module.icon;
                const active = module.id === selectedModule.id;
                return (
                  <button
                    key={module.id}
                    type="button"
                    onClick={() => selectModule(module.id)}
                    className={[
                      "flex min-w-56 items-start gap-3 rounded-xl border p-3 text-left transition md:min-w-0",
                      active
                        ? "border-emerald-300 bg-card text-emerald-950 shadow-sm ring-2 ring-emerald-100"
                        : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-card",
                    ].join(" ")}
                    aria-current={active ? "step" : undefined}
                  >
                    <span className={[
                      "grid size-9 shrink-0 place-items-center rounded-xl",
                      active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200/70 text-slate-600",
                    ].join(" ")}>
                      <Icon className="size-4.5" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold">{module.title}</span>
                      <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">{module.summary}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="min-h-0 overflow-y-auto p-5 sm:p-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700">
                  {selectedModule.title} · Bước {stepIndex + 1}/{selectedModule.steps.length}
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{step.title}</h2>
              </div>
              <div className="flex gap-1" aria-label="Tiến độ hướng dẫn">
                {selectedModule.steps.map((item, index) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setStepIndex(index)}
                    className={[
                      "h-2.5 rounded-full transition-all",
                      index === stepIndex ? "w-8 bg-emerald-600" : "w-2.5 bg-slate-200 hover:bg-slate-300",
                    ].join(" ")}
                    aria-label={`Mở bước ${index + 1}`}
                  />
                ))}
              </div>
            </div>

            <GuideIllustration visual={step.visual} focusLabel={step.focusLabel} />

            <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,.7fr)]">
              <p className="leading-6 text-slate-600">{step.description}</p>
              <div className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                <span><strong>Thao tác:</strong> {step.action}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
                disabled={stepIndex === 0}
              >
                <ChevronLeft /> Bước trước
              </Button>
              <div className="flex gap-2">
                {step.route && (
                  <Button type="button" variant="outline" onClick={openFeature}>
                    Mở chức năng
                  </Button>
                )}
                {stepIndex < selectedModule.steps.length - 1 ? (
                  <Button type="button" onClick={() => setStepIndex((current) => current + 1)}>
                    Bước tiếp <ChevronRight />
                  </Button>
                ) : (
                  <Button type="button" onClick={() => onOpenChange(false)}>
                    Đã hiểu
                  </Button>
                )}
              </div>
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function GuideIllustration({ visual, focusLabel }: { visual: GuideVisual; focusLabel: string }) {
  const target = guideTargets[visual];
  const endX = (target.left + target.width / 2) * 8;
  const endY = (target.top + target.height / 2) * 3;
  return (
    <div
      className="relative h-64 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 to-emerald-50 p-4 shadow-inner sm:h-72 sm:p-6"
      role="img"
      aria-label={`Minh họa: ${focusLabel}`}
    >
      <span className="absolute left-4 top-3 z-20 rounded-full bg-card/90 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-slate-500 shadow-sm">
        Ảnh minh họa
      </span>
      <div className="mx-auto mt-7 h-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-xl border bg-card shadow-lg">
        <div className="flex h-8 items-center gap-1.5 border-b bg-slate-50 px-3">
          <span className="size-2 rounded-full bg-rose-300" />
          <span className="size-2 rounded-full bg-amber-300" />
          <span className="size-2 rounded-full bg-emerald-300" />
          <span className="ml-3 h-2 w-28 rounded bg-slate-200" />
        </div>
        <MockScreen visual={visual} />
      </div>

      <div
        className="pointer-events-none absolute z-20 rounded-[999px] border-4 border-amber-400 bg-amber-100/25 shadow-[0_0_0_6px_rgba(251,191,36,.18)] motion-safe:animate-pulse"
        style={{
          left: `${target.left}%`,
          top: `${target.top}%`,
          width: `${target.width}%`,
          height: `${target.height}%`,
        }}
      >
        <span className="sr-only">Vùng cần chú ý</span>
      </div>
      <svg className="pointer-events-none absolute inset-0 z-30 size-full" viewBox="0 0 800 300" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <marker id={`guide-arrow-${visual}`} markerWidth="10" markerHeight="10" refX="8" refY="4" orient="auto" markerUnits="strokeWidth">
            <path d="M0,0 L0,8 L9,4 z" fill="#d97706" />
          </marker>
        </defs>
        <path
          d={`M 690 48 C ${Math.max(endX + 80, 570)} 78, ${Math.min(endX + 90, 675)} ${Math.max(endY - 55, 105)}, ${endX} ${endY}`}
          fill="none"
          stroke="#d97706"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="8 7"
          markerEnd={`url(#guide-arrow-${visual})`}
        />
      </svg>
      <span className="absolute right-4 top-10 z-40 max-w-40 rounded-xl bg-amber-500 px-3 py-2 text-center text-xs font-bold text-white shadow-lg sm:right-7">
        {focusLabel}
      </span>
    </div>
  );
}

const guideTargets: Record<GuideVisual, { left: number; top: number; width: number; height: number }> = {
  navigation: { left: 9, top: 38, width: 24, height: 44 },
  lunchMenu: { left: 10, top: 38, width: 49, height: 18 },
  lunchDishes: { left: 10, top: 51, width: 50, height: 34 },
  lunchCart: { left: 62, top: 43, width: 26, height: 42 },
  lunchReview: { left: 11, top: 55, width: 55, height: 27 },
  lunchPayment: { left: 11, top: 37, width: 55, height: 47 },
  lunchHistory: { left: 11, top: 45, width: 56, height: 39 },
  todo: { left: 11, top: 48, width: 56, height: 34 },
  schedule: { left: 10, top: 36, width: 57, height: 43 },
  fitness: { left: 36, top: 43, width: 49, height: 39 },
  health: { left: 10, top: 39, width: 57, height: 44 },
  finance: { left: 10, top: 38, width: 77, height: 45 },
  music: { left: 10, top: 40, width: 50, height: 42 },
  assistant: { left: 46, top: 58, width: 41, height: 26 },
  notifications: { left: 11, top: 48, width: 56, height: 34 },
  profile: { left: 11, top: 48, width: 56, height: 34 },
  admin: { left: 11, top: 48, width: 56, height: 34 },
};

function MockScreen({ visual }: { visual: GuideVisual }) {
  if (visual === "navigation") {
    return (
      <div className="grid h-full grid-cols-[32%_1fr]">
        <div className="space-y-2 bg-[#0c2821] p-3">
          <div className="mb-4 h-3 w-20 rounded bg-emerald-300/80" />
          {["Tổng quan", "Đặt cơm", "Việc cần làm", "Rèn luyện"].map((label, index) => (
            <div key={label} className={`rounded-lg px-2 py-2 text-[0.65rem] ${index === 1 ? "bg-card font-bold text-emerald-950" : "bg-white/5 text-white/70"}`}>
              {label}
            </div>
          ))}
        </div>
        <div className="space-y-3 p-4">
          <div className="h-4 w-28 rounded bg-slate-800" />
          <div className="grid grid-cols-2 gap-3"><div className="h-20 rounded-lg bg-emerald-50" /><div className="h-20 rounded-lg bg-slate-100" /></div>
        </div>
      </div>
    );
  }

  if (
    visual === "lunchMenu" ||
    visual === "lunchDishes" ||
    visual === "lunchCart" ||
    visual === "lunchReview" ||
    visual === "lunchPayment" ||
    visual === "lunchHistory"
  ) {
    return <LunchGuideMock visual={visual} />;
  }

  if (visual === "todo") {
    return <MockList title="Việc hôm nay" icon="✓" rows={["Chuẩn bị báo cáo", "Gọi khách hàng", "Đi tập 18:00"]} />;
  }
  if (visual === "schedule") {
    return (
      <div className="p-4"><div className="mb-3 flex gap-2">{["Ngày", "Tuần", "Tháng"].map((item, index) => <span key={item} className={`rounded-full px-3 py-1 text-[0.6rem] ${index === 1 ? "bg-emerald-600 text-white" : "bg-slate-100"}`}>{item}</span>)}</div><div className="grid grid-cols-5 gap-1">{Array.from({ length: 20 }, (_, index) => <div key={index} className={`h-7 rounded border ${index === 8 || index === 13 ? "bg-emerald-100" : "bg-card"}`} />)}</div></div>
    );
  }
  if (visual === "fitness") {
    return (
      <div className="grid h-full grid-cols-[34%_1fr] gap-3 p-4"><div className="grid place-items-center rounded-xl bg-emerald-100 text-4xl">🏋️</div><div className="space-y-2"><div className="h-4 w-32 rounded bg-slate-700" /><div className="flex gap-2"><span className="rounded-full bg-emerald-100 px-2 py-1 text-[0.55rem]">Nhóm cơ: Lưng</span><span className="rounded-full bg-slate-100 px-2 py-1 text-[0.55rem]">Dụng cụ: Tạ</span></div><div className="h-2 w-full rounded bg-slate-200" /><div className="h-2 w-5/6 rounded bg-slate-200" /><div className="mt-3 grid grid-cols-4 gap-2">{["3 hiệp", "10 lần", "20 kg", "RIR 2"].map((item) => <div key={item} className="rounded-lg border p-2 text-center text-[0.55rem]">{item}</div>)}</div></div></div>
    );
  }
  if (visual === "health") {
    return (
      <div className="p-4"><div className="grid grid-cols-3 gap-2">{["1.850 kcal", "102 g đạm", "1,8 lít nước"].map((item) => <div key={item} className="rounded-lg bg-emerald-50 p-3 text-center text-[0.6rem] font-bold text-emerald-900">{item}</div>)}</div><div className="mt-4 flex h-20 items-end gap-2 rounded-lg bg-slate-50 px-4 pt-3">{[35, 60, 48, 75, 66, 88, 70].map((height, index) => <div key={index} className="flex-1 rounded-t bg-emerald-400" style={{ height: `${height}%` }} />)}</div></div>
    );
  }
  if (visual === "finance") {
    return (
      <div className="h-full p-4">
        <div className="grid grid-cols-4 gap-2">
          {["Thu nhập", "Chi tiêu", "Bắt buộc", "Linh hoạt"].map((item, index) => (
            <div key={item} className={`rounded-lg p-2 text-center text-[0.55rem] font-bold ${index === 3 ? "bg-blue-100 text-blue-900" : "bg-emerald-50 text-emerald-900"}`}>
              <span className="block">{item}</span>
              <span className="mt-1 block">{["18,0 tr", "7,2 tr", "5,4 tr", "5,4 tr"][index]}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[42%_1fr] gap-3">
          <div className="space-y-2 rounded-lg border p-2 text-[0.55rem]">
            <p className="font-bold">Tài khoản</p>
            <p>Ngân hàng · 12,5 tr</p>
            <p>Tiền mặt · 750 nghìn</p>
          </div>
          <div className="space-y-2 rounded-lg border p-2 text-[0.55rem]">
            <p className="font-bold">Ngân sách tháng</p>
            <div className="h-2 overflow-hidden rounded bg-slate-100"><div className="h-full w-4/5 bg-amber-400" /></div>
            <p>Ăn uống đã dùng 80%</p>
          </div>
        </div>
      </div>
    );
  }
  if (visual === "music") {
    return (
      <div className="grid h-full grid-cols-[1fr_36%] gap-3 p-4">
        <div className="space-y-2">
          {["1. Khởi động ngón · 3 phút", "2. Đổi hợp âm C ↔ G · 5 phút", "3. Quạt chả theo nhịp · 7 phút"].map((row, index) => (
            <div key={row} className={`flex items-center justify-between rounded-lg border p-2 text-[0.58rem] ${index === 1 ? "bg-emerald-50 font-bold" : "bg-card"}`}>
              <span>{row}</span>
              <span className="tabular-nums">{index === 1 ? "03:42" : index === 0 ? "✓" : "—"}</span>
            </div>
          ))}
        </div>
        <div className="rounded-lg bg-emerald-50 p-3 text-center">
          <div className="text-[0.6rem] font-bold text-emerald-900">Chuỗi 5 ngày</div>
          <div className="mt-2 flex h-12 items-end gap-1">{[30, 55, 40, 80, 65, 90, 50].map((height, index) => <div key={index} className="flex-1 rounded-t bg-emerald-400" style={{ height: `${height}%` }} />)}</div>
          <div className="mt-2 text-[0.55rem]">♩ = 80 BPM</div>
        </div>
      </div>
    );
  }
  if (visual === "assistant") {
    return <div className="space-y-3 p-4"><div className="mr-20 rounded-xl rounded-tl-sm bg-slate-100 p-3 text-[0.6rem]">Hãy giúp tôi lập kế hoạch tập 3 buổi.</div><div className="ml-14 rounded-xl rounded-tr-sm bg-emerald-100 p-3 text-[0.6rem]">Tôi đã chuẩn bị gợi ý. Bạn kiểm tra trước khi xác nhận nhé.</div><div className="ml-auto h-8 w-28 rounded-lg bg-emerald-600" /></div>;
  }
  if (visual === "notifications") {
    return <MockList title="Thông báo" icon="🔔" rows={["Menu trưa đã được mở", "Nhắc lịch lúc 15:00", "Yêu cầu quyền mới"]} />;
  }
  if (visual === "profile") {
    return <MockList title="Quyền tài khoản" icon="●" rows={["Đặt cơm · Đã bật", "Rèn luyện · Đã bật", "Sức khỏe · Chưa bật"]} />;
  }
  return <MockList title="Quản lý người dùng" icon="⚙" rows={["Nguyễn Văn A · Đặt cơm", "Trần Thị B · Rèn luyện", "Lê Văn C · Sức khỏe"]} />;
}

function LunchGuideMock({
  visual,
}: {
  visual:
    | "lunchMenu"
    | "lunchDishes"
    | "lunchCart"
    | "lunchReview"
    | "lunchPayment"
    | "lunchHistory";
}) {
  if (visual === "lunchReview") {
    return (
      <div className="grid h-full grid-cols-[42%_1fr] gap-3 p-4">
        <div className="overflow-hidden rounded-xl border bg-slate-100">
          <div className="grid h-24 place-items-center bg-gradient-to-br from-orange-100 to-amber-200 text-4xl" aria-hidden="true">🍱</div>
          <div className="p-2 text-[0.6rem] font-bold">Sườn ram + Trứng chiên</div>
        </div>
        <div className="rounded-xl border bg-card p-3">
          <p className="text-[0.65rem] font-bold">Đánh giá món đã ăn</p>
          <div className="my-3 text-lg tracking-wider text-amber-400">★★★★★</div>
          <div className="h-9 rounded-lg border bg-slate-50 px-2 py-1 text-[0.52rem] text-slate-500">Món vừa vị, giao đúng giờ...</div>
          <div className="mt-2 h-7 rounded-lg bg-emerald-600 text-center text-[0.55rem] font-bold leading-7 text-white">Lưu đánh giá</div>
        </div>
      </div>
    );
  }

  if (visual === "lunchPayment") {
    return (
      <div className="grid h-full grid-cols-[1fr_38%] gap-3 p-4">
        <div className="space-y-2 rounded-xl border p-3">
          <p className="text-[0.65rem] font-bold">Tạo yêu cầu thanh toán</p>
          <div className="flex gap-2"><span className="flex-1 rounded-lg bg-emerald-100 p-2 text-center text-[0.55rem] font-bold">Nạp quỹ</span><span className="flex-1 rounded-lg bg-slate-100 p-2 text-center text-[0.55rem]">Trả công nợ</span></div>
          <div className="rounded-lg border p-2 text-[0.55rem]">Số tiền: 100.000 đ</div>
          <div className="h-7 rounded-lg bg-emerald-600 text-center text-[0.55rem] font-bold leading-7 text-white">Gửi yêu cầu</div>
        </div>
        <div className="grid place-items-center rounded-xl border bg-card p-3">
          <div className="grid size-20 grid-cols-5 gap-0.5 bg-slate-900 p-1">{Array.from({ length: 25 }, (_, index) => <span key={index} className={index % 3 === 0 ? "bg-white" : "bg-slate-900"} />)}</div>
          <span className="text-[0.5rem] font-semibold">Quét QR ngân hàng</span>
        </div>
      </div>
    );
  }

  if (visual === "lunchHistory") {
    return (
      <div className="h-full p-4">
        <div className="mb-3 flex gap-2"><span className="rounded-full bg-emerald-600 px-3 py-1 text-[0.55rem] font-bold text-white">Lịch sử</span><span className="rounded-full bg-slate-100 px-3 py-1 text-[0.55rem]">Sổ quỹ</span></div>
        <div className="space-y-2">
          {["03/09 · Sườn ram + Trứng chiên · 35.000 đ", "02/09 · Cá kho + Rau xào · 35.000 đ", "01/09 · Hoàn đơn · +35.000 đ"].map((row, index) => (
            <div key={row} className="flex items-center gap-3 rounded-lg border p-2.5 text-[0.58rem]"><span className={`size-2 rounded-full ${index === 2 ? "bg-blue-500" : "bg-emerald-500"}`} /><span className="flex-1">{row}</span><span className="font-semibold">{index === 2 ? "Đã hoàn" : "Đã đặt"}</span></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="grid h-full grid-cols-[1fr_36%] gap-3 p-4">
      <div className="space-y-2">
        <div className="flex gap-2">
          <div className={`h-7 flex-1 rounded-lg px-2 text-[0.55rem] font-semibold leading-7 ${visual === "lunchMenu" ? "bg-emerald-100 ring-2 ring-emerald-400" : "bg-emerald-100"}`}>Menu quán Vũ · Người nhận: Tôi</div>
          <div className="h-7 w-20 rounded-lg bg-slate-100 text-center text-[0.5rem] leading-7">Cơm 2 món</div>
        </div>
        <div className={`grid grid-cols-2 gap-2 rounded-lg ${visual === "lunchDishes" ? "ring-2 ring-emerald-300" : ""}`}>
          {["Sườn ram", "Trứng chiên", "Cá kho", "Rau xào"].map((item, index) => (
            <div key={item} className="flex h-10 items-center gap-2 rounded-lg border px-2 text-[0.55rem]"><span className={`size-3 rounded-full border-2 ${index < 2 ? "border-emerald-500 bg-emerald-100" : "border-slate-300"}`} /><span>{item}</span></div>
          ))}
        </div>
      </div>
      <div className={`rounded-lg bg-emerald-50 p-3 ${visual === "lunchCart" ? "ring-2 ring-amber-300" : ""}`}><div className="mb-2 text-[0.65rem] font-bold text-emerald-900">Giỏ đặt cơm</div><div className="rounded border bg-card p-2 text-[0.5rem]">Tôi · Sườn ram + Trứng chiên</div><div className="mt-2 text-right text-[0.55rem] font-bold">35.000 đ</div><div className="mt-2 h-7 rounded-lg bg-emerald-600 text-center text-[0.52rem] font-bold leading-7 text-white">Đặt 1 phần</div></div>
    </div>
  );
}

function MockList({ title, icon, rows }: { title: string; icon: string; rows: string[] }) {
  return (
    <div className="p-4">
      <div className="mb-3 text-xs font-bold text-slate-800">{title}</div>
      <div className="space-y-2">
        {rows.map((row, index) => (
          <div key={row} className="flex items-center gap-3 rounded-lg border bg-card p-2.5">
            <span className={`grid size-6 place-items-center rounded-full text-[0.6rem] ${index === 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100"}`}>{icon}</span>
            <span className="text-[0.62rem] text-slate-700">{row}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
