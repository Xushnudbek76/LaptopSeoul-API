/**
 * Sample data for LaptopSeoul: 40 laptops and 20 customer accounts.
 *
 *   npm run seed           remove the old sample data, then insert it again
 *   npm run seed:remove    remove the sample data only
 *
 * Every row this script creates carries `seedTag`, so it can be
 * removed without touching real products, customers or orders. It never
 * creates orders or reviews: on a public shop those would be fake reviews.
 *
 * Laptop images are the makers' official product images, hotlinked from
 * their own sites (see SEED_SOURCES.md). Customer passwords are random and
 * never printed.
 */
import "dotenv/config";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { pool, prisma } from "../src/libs/prisma";
import { KRW_PER_USD } from "../src/libs/store.config";

const SEED_TAG = "laptopseoul-sample-v1";
const DAY = 24 * 60 * 60 * 1000;

/* ----------------------------------------------------------------- images */

// Official product images, hotlinked from each maker's own site or CDN
// (chosen by the owner, who accepted that they are the makers' copyright).
// Every URL was opened and checked against its model; see SEED_SOURCES.md.
const APPLE = (n: string) =>
  `https://store.storeimages.cdn-apple.com/1/as-images.apple.com/is/${n}?wid=1200&hei=800&fmt=jpeg&qlt=90`;
const SAMSUNG = (path: string) => `https://images.samsung.com/is/image/samsung/p6pim/hk_en/${path}?$720_576_JPG$`;
const LG = (md: string, n: string) => `https://static.lge.co.kr/kr/images/notebook/${md}/gallery/medium${n}.jpg`;
const LENOVO = (path: string) => `https://${path}`;
const ASUS = (id: string) => `https://dlcdnwebimgs.asus.com/gain/${id}`;
const HP = (id: string) => `https://hp.widen.net/content/${id}/webp/${id}.png?w=1000&dpi=72&color=ffffff00`;
const DELL = (path: string) =>
  `https://i.dell.com/is/image/DellContent/content/dam/ss2/product-images/dell-client-products/notebooks/${path}?fmt=png-alpha&wid=1000`;
const MSI = (id: string) => `https://storage-asset.msi.com/global/picture/product/${id}.webp`;
const ACER = (n: string) => `https://images.acer.com/is/image/acer/${n}?$Line-Overview-L$`;
const SURFACE = (path: string) => `https://images.ctfassets.net/jy9s7k22hbg4/${path}`;

/* ----------------------------------------------------------------- laptops */

type L = {
  brand: string; category: string; name: string; krw: number; stock: number;
  ram: number; storage: number; cpu: string; gpu: string; size: number;
  condition?: "NEW" | "REFURBISHED" | "USED"; images: string[];
  views: number; daysAgo: number; desc: string;
};

const LAPTOPS: L[] = [
  // Apple
  { brand: "APPLE", category: "ULTRABOOK", name: "MacBook Air 13 M4 (스카이 블루)", krw: 1590000, stock: 14, ram: 16, storage: 256, cpu: "Apple M4 (10코어 CPU)", gpu: "Apple 8코어 GPU", size: 13.6, views: 1840, daysAgo: 62,
    images: [APPLE("mba13-skyblue-select-202503"), APPLE("macbook-air-size-unselect-202601-gallery-2"), APPLE("macbook-air-size-unselect-202601-gallery-3")],
    desc: "1.24kg 무게에 최대 18시간 배터리. 팬이 없어 조용하고, 대학생·직장인 첫 맥북으로 가장 많이 찾는 모델입니다." },
  { brand: "APPLE", category: "ULTRABOOK", name: "MacBook Air 15 M4 (미드나이트)", krw: 2190000, stock: 8, ram: 16, storage: 512, cpu: "Apple M4 (10코어 CPU)", gpu: "Apple 10코어 GPU", size: 15.3, views: 960, daysAgo: 58,
    images: [APPLE("mba15-midnight-select-202503"), APPLE("mba15-skyblue-select-202503")],
    desc: "넓은 15.3형 Liquid Retina 화면과 6스피커 사운드. 문서·엑셀 작업을 큰 화면으로 하고 싶은 분께 추천합니다." },
  { brand: "APPLE", category: "ULTRABOOK", name: "MacBook Air 13 M3 (리퍼)", krw: 1090000, stock: 3, ram: 8, storage: 256, cpu: "Apple M3 (8코어 CPU)", gpu: "Apple 8코어 GPU", size: 13.6, condition: "REFURBISHED", views: 730, daysAgo: 40,
    images: [APPLE("mba13-midnight-select-202402"), APPLE("mba13-starlight-select-202402")],
    desc: "애플 공인 리퍼 제품(미드나이트/스타라이트). 배터리 사이클 50회 미만, 외관 A급. 매장 1년 무상 보증이 포함됩니다." },
  { brand: "APPLE", category: "BUSINESS", name: "MacBook Pro 14 M4 (스페이스 블랙)", krw: 2390000, stock: 6, ram: 16, storage: 512, cpu: "Apple M4 (10코어 CPU)", gpu: "Apple 10코어 GPU", size: 14.2, views: 1320, daysAgo: 21,
    images: [APPLE("mbp14-spaceblack-select-202410"), APPLE("mbp14-spaceblack-gallery1-202410"), APPLE("mbp14-spaceblack-gallery2-202410")],
    desc: "Liquid Retina XDR 디스플레이와 HDMI·SD 카드 슬롯. 사진 보정, 영상 편집 입문, 개발 작업까지 여유 있게 처리합니다." },
  { brand: "APPLE", category: "WORKSTATION", name: "MacBook Pro 16 M4 Max", krw: 6490000, stock: 2, ram: 64, storage: 2000, cpu: "Apple M4 Max (16코어 CPU)", gpu: "Apple 40코어 GPU", size: 16.2, views: 410, daysAgo: 95,
    images: [APPLE("mbp16-spaceblack-select-202410"), APPLE("mbp16-spaceblack-gallery2-202410"), APPLE("mbp16-silver-select-202410")],
    desc: "64GB 통합 메모리, 2TB SSD. 8K 영상 편집, 3D 렌더링, 로컬 AI 모델 실행용 최고 사양 맥북입니다. 스페이스 블랙/실버." },

  // Samsung
  { brand: "SAMSUNG", category: "ULTRABOOK", name: "Galaxy Book5 Pro 14 (NP940XHA)", krw: 2090000, stock: 10, ram: 16, storage: 512, cpu: "Intel Core Ultra 5 226V", gpu: "Intel Arc 130V", size: 14, views: 1210, daysAgo: 70,
    images: [SAMSUNG("np940xha-kg3hk/gallery/hk-en-galaxy-book5-pro-14-inch-np940-534986-np940xha-kg3hk-thumb-550408845"), SAMSUNG("feature/others/hk-en-feature-galaxy-book5-pro-14-inch-np940-534986-545246371")],
    desc: "3K AMOLED 120Hz 터치 디스플레이, 1.23kg. 갤럭시 폰과 퀵쉐어·멀티 컨트롤로 연결되어 삼성 사용자에게 특히 편리합니다." },
  { brand: "SAMSUNG", category: "OTHER", name: "Galaxy Book5 Pro 360 16 (NP960QHA)", krw: 2590000, stock: 5, ram: 32, storage: 1000, cpu: "Intel Core Ultra 7 256V", gpu: "Intel Arc 140V", size: 16, views: 540, daysAgo: 66,
    images: [SAMSUNG("np960qha-ks1hk/gallery/hk-en--np960qha-ks1hk-thumb-550408675")],
    desc: "360도 회전 2-in-1. S펜이 기본 포함되어 필기·드로잉이 가능하고, 16형 AMOLED로 영상 감상에도 좋습니다." },
  { brand: "SAMSUNG", category: "ULTRABOOK", name: "Galaxy Book4 Edge 14 (NP940XMA)", krw: 1890000, stock: 4, ram: 16, storage: 512, cpu: "Snapdragon X Elite (X1E-80-100)", gpu: "Qualcomm Adreno", size: 14, views: 380, daysAgo: 150,
    images: [SAMSUNG("np940xma-kb1hk/gallery/hk-en-galaxy-book4-edge-14-inch-np940xmaa-np940xma-kb1hk-thumb-542010362"), SAMSUNG("np940xma-kb1hk/gallery/hk-en--np940xma-kb1hk-thumb-550414074"), SAMSUNG("np940xma-kb1hk/gallery/hk-en-galaxy-book4-edge-14-inch-np940xmaa-np940xma-kb1hk-thumb-542010366")],
    desc: "스냅드래곤 X Elite 탑재 Copilot+ PC. 최대 20시간 배터리로 충전기 없이 하루 종일 사용 가능합니다. 일부 게임·보안 프로그램 호환성은 확인이 필요합니다." },

  // LG
  { brand: "LG", category: "ULTRABOOK", name: "LG 그램 AI 16 (16Z90T)", krw: 1759000, stock: 11, ram: 16, storage: 512, cpu: "Intel Core Ultra 5 225H", gpu: "Intel Arc Graphics", size: 16, views: 1460, daysAgo: 88,
    images: [LG("md10539826", "01"), LG("md10539826", "02"), LG("md10539826", "03")],
    desc: "16형인데 1.2kg대. 대용량 배터리와 WQXGA 화면으로 '가벼운 대화면 노트북'의 대표 모델입니다. 화이트 색상." },
  { brand: "LG", category: "BUSINESS", name: "LG 그램 Pro AI 16 (16Z90TS)", krw: 2190000, stock: 0, ram: 16, storage: 512, cpu: "Intel Core Ultra 5 226V", gpu: "Intel Arc 130V", size: 16, views: 690, daysAgo: 84,
    images: [LG("md10503826", "01"), LG("md10503826", "02"), LG("md10503826", "03")],
    desc: "얇고 가벼운 그램 Pro, 옵시디언 블랙. Copilot+ PC로 AI 기능을 지원합니다. 현재 품절, 입고 알림은 고객센터로 문의해 주세요." },
  { brand: "LG", category: "WORKSTATION", name: "LG 그램 Pro AI 16 RTX (16Z90TR)", krw: 2590000, stock: 3, ram: 32, storage: 1000, cpu: "Intel Core Ultra 5 225H", gpu: "NVIDIA GeForce RTX 5050 8GB", size: 16, views: 520, daysAgo: 35,
    images: [LG("md10533832", "01"), LG("md10533832", "02"), LG("md10533832", "03")],
    desc: "그램 최초로 RTX 50 시리즈 외장 그래픽 탑재. 가벼운 무게로 영상 편집·3D 작업까지 가능한 크리에이터용 그램입니다." },

  // Lenovo
  { brand: "LENOVO", category: "BUSINESS", name: "ThinkPad X1 Carbon Gen 12", krw: 2990000, stock: 4, ram: 32, storage: 1000, cpu: "Intel Core Ultra 7 155U", gpu: "Intel Graphics", size: 14, views: 610, daysAgo: 52,
    images: [LENOVO("p2-ofp.static.pub/ShareResource/na/products/thinkpad/560x450/lenovo-thinkpad-x1-carbon-g12.png"), LENOVO("p4-ofp.static.pub/ShareResource/na/products/thinkpad/560x450/lenovo-thinkpad-x1-carbon-g12-01.png")],
    desc: "1.09kg 카본 섬유 바디, 명성 그대로의 씽크패드 키보드와 MIL-STD 내구성. 법인 구매 시 세금계산서 발행 가능합니다." },
  { brand: "LENOVO", category: "BUSINESS", name: "ThinkPad T14 Gen 5 (Intel)", krw: 1690000, stock: 12, ram: 16, storage: 512, cpu: "Intel Core Ultra 5 125U", gpu: "Intel Graphics", size: 14, views: 340, daysAgo: 130,
    images: [LENOVO("p4-ofp.static.pub//fes/cms/2024/03/27/7p53rmw90imz3bm3yaospkfkh1t274701933.png"), LENOVO("p3-ofp.static.pub//fes/cms/2024/03/07/kx7noezmbsckpk7oil4goq97gw9yfp669751.jpg")],
    desc: "기업에서 가장 많이 쓰는 표준 업무용 노트북. 메모리 교체가 가능하고 포트 구성이 넉넉합니다." },
  { brand: "LENOVO", category: "GAMING", name: "Legion Pro 7i Gen 9", krw: 3990000, stock: 3, ram: 32, storage: 2000, cpu: "Intel Core i9-14900HX", gpu: "NVIDIA GeForce RTX 4080 12GB", size: 16, views: 1530, daysAgo: 28,
    images: [LENOVO("p1-ofp.static.pub//fes/cms/2024/09/12/q6fb2891avf5ok5et6ppuhuuilu0cq939626.png"), LENOVO("p2-ofp.static.pub//fes/cms/2024/09/12/hdtezbo787yrezwa710a384b6d6v6x258771.png")],
    desc: "i9-14900HX + RTX 4080, 240Hz QHD+. 최신 AAA 게임을 높은 옵션으로 즐길 수 있는 하이엔드 게이밍 노트북입니다." },
  { brand: "LENOVO", category: "GAMING", name: "LOQ 15IRX9 (RTX 4050)", krw: 1290000, stock: 15, ram: 16, storage: 512, cpu: "Intel Core i5-13450HX", gpu: "NVIDIA GeForce RTX 4050 6GB", size: 15.6, views: 2110, daysAgo: 100,
    images: [LENOVO("p2-ofp.static.pub//fes/cms/2024/02/13/n1aqzih0e9ys1pa9hd79qolda3paje315448.png"), LENOVO("p3-ofp.static.pub//fes/cms/2024/02/13/wkro6hrunwivudzkqxk3swwa4voap0659031.png")],
    desc: "롤, 발로란트, 배그를 144Hz로. 첫 게이밍 노트북을 찾는 학생들에게 가장 인기 있는 가성비 모델입니다." },
  { brand: "LENOVO", category: "BUDGET", name: "IdeaPad Slim 5 Gen 9 14 (AMD)", krw: 990000, stock: 20, ram: 16, storage: 512, cpu: "AMD Ryzen 5 8645HS", gpu: "AMD Radeon 760M", size: 14, views: 1070, daysAgo: 120,
    images: [LENOVO("p4-ofp.static.pub//fes/cms/2024/09/16/6b41yin3taay4m7wtg07zqibtd4o5r688553.png"), LENOVO("p3-ofp.static.pub//fes/cms/2024/02/05/617m4r09nfj3jqss64hlb6ikbskjut631018.jpg")],
    desc: "100만원 이하에서 라이젠 5, 16GB, 512GB. 1.4kg대 메탈 바디로 가격 대비 완성도가 뛰어난 14형 노트북입니다." },
  { brand: "LENOVO", category: "WORKSTATION", name: "ThinkPad P16v Gen 2", krw: 3890000, stock: 2, ram: 32, storage: 1000, cpu: "Intel Core Ultra 7 165H", gpu: "NVIDIA RTX 2000 Ada 8GB", size: 16, views: 180, daysAgo: 75,
    images: [LENOVO("p1-ofp.static.pub//fes/cms/2024/04/16/c2s4ig87a4qwrry3478hgvwe1vhka0489560.png"), LENOVO("p2-ofp.static.pub//fes/cms/2024/04/26/q1p9wlhqbad7gj7m6nff8f0aqa3qk4951798.png"), LENOVO("p2-ofp.static.pub//fes/cms/2024/04/16/8kcixrn5jt3cxp7u6fb0nj95p6p1bq849426.png")],
    desc: "ISV 인증 16형 모바일 워크스테이션. CAD, BIM, 영상 편집 등 전문 소프트웨어를 안정적으로 실행합니다." },

  // ASUS
  { brand: "ASUS", category: "GAMING", name: "ROG Zephyrus G14 (2025)", krw: 3590000, stock: 5, ram: 32, storage: 1000, cpu: "AMD Ryzen AI 9 HX 370", gpu: "NVIDIA GeForce RTX 5070 Ti 12GB", size: 14, views: 1680, daysAgo: 45,
    images: [ASUS("BA146EC2-FF9D-4A8E-A91A-C9F864DE6BBB")],
    desc: "1.5kg 알루미늄 바디에 RTX 5070 Ti. 3K OLED 120Hz, 휴대성과 성능을 모두 원하는 분께 추천하는 14형 게이밍 노트북입니다." },
  { brand: "ASUS", category: "GAMING", name: "ROG Strix SCAR 18 (2025)", krw: 6990000, stock: 1, ram: 64, storage: 2000, cpu: "Intel Core Ultra 9 275HX", gpu: "NVIDIA GeForce RTX 5090 24GB", size: 18, views: 890, daysAgo: 30,
    images: [ASUS("30B02883-1847-4CA8-80AC-393A69BB7CD2")],
    desc: "RTX 5090, 18형 2.5K 240Hz Mini LED. 데스크톱을 대체할 수 있는 최고 사양 게이밍 머신입니다. 매장 단 1대 남았습니다." },
  { brand: "ASUS", category: "GAMING", name: "TUF Gaming A15 (2023, RTX 4060)", krw: 1390000, stock: 9, ram: 16, storage: 512, cpu: "AMD Ryzen 7 7735HS", gpu: "NVIDIA GeForce RTX 4060 8GB", size: 15.6, views: 1390, daysAgo: 115,
    images: [ASUS("8b25250f-bf55-425f-93bd-b5d8e2744b3e/")],
    desc: "군용 규격 내구성 테스트를 통과한 튼튼한 게이밍 노트북. RTX 4060으로 대부분의 게임을 FHD 높음 옵션으로 즐길 수 있습니다." },
  { brand: "ASUS", category: "ULTRABOOK", name: "Zenbook 14 OLED (UX3405)", krw: 1390000, stock: 10, ram: 16, storage: 512, cpu: "Intel Core Ultra 5 125H", gpu: "Intel Arc Graphics", size: 14, views: 820, daysAgo: 105,
    images: [ASUS("be67987f-28c5-40d9-aaa6-d14c3ef73839/")],
    desc: "3K OLED 화면, 1.2kg. 선명한 화면으로 영상 감상에 좋고 75Wh 배터리로 오래 갑니다. 폰더 블루/풋지 실버." },
  { brand: "ASUS", category: "BUDGET", name: "Vivobook 15 (X1504VA)", krw: 799000, stock: 16, ram: 16, storage: 512, cpu: "Intel Core i5-1335U", gpu: "Intel Iris Xe", size: 15.6, views: 940, daysAgo: 160,
    images: [ASUS("72549656-e4c9-4d7b-94a6-f391d3a9e9e6/")],
    desc: "80만원대 15.6형 노트북. 문서 작업, 인강, 웹서핑 등 기본 용도에 충분한 성능입니다." },
  { brand: "ASUS", category: "CHROMEBOOK", name: "Chromebook Plus CX34", krw: 590000, stock: 6, ram: 8, storage: 128, cpu: "Intel Core i3-1215U", gpu: "Intel UHD Graphics", size: 14, views: 210, daysAgo: 155,
    images: [ASUS("6a292379-b720-4093-8540-d43782c9bd96/")],
    desc: "부팅 몇 초, 자동 업데이트, 바이러스 걱정 없는 크롬OS. 자녀 학습용이나 서브 노트북으로 좋습니다." },

  // HP
  { brand: "HP", category: "GAMING", name: "OMEN MAX 16 (RTX 5080)", krw: 4290000, stock: 3, ram: 32, storage: 1000, cpu: "Intel Core Ultra 9 275HX", gpu: "NVIDIA GeForce RTX 5080 16GB", size: 16, views: 470, daysAgo: 33,
    images: [HP("zmovmcutvc"), HP("lqn8lcr9qo")],
    desc: "HP 게이밍 라인 최상위 모델. RGB 키보드와 강력한 냉각 시스템으로 장시간 고사양 게임에도 성능이 안정적입니다." },
  { brand: "HP", category: "GAMING", name: "OMEN 16 (RTX 5060)", krw: 2190000, stock: 7, ram: 16, storage: 1000, cpu: "Intel Core i7-14650HX", gpu: "NVIDIA GeForce RTX 5060 8GB", size: 16.1, views: 760, daysAgo: 90,
    images: [HP("drvtkcjy74"), HP("pyqhkpu22d")],
    desc: "RTX 5060 탑재 16.1형 게이밍 노트북. 평소엔 업무용, 퇴근 후엔 게임용으로 쓰기 좋은 올라운더입니다." },

  // Dell
  { brand: "DELL", category: "ULTRABOOK", name: "XPS 13 (2026, 스카이)", krw: 2290000, stock: 5, ram: 16, storage: 512, cpu: "Intel Core Ultra 7 (Series 3)", gpu: "Intel Arc Graphics", size: 13.4, views: 650, daysAgo: 9,
    images: [DELL("xps-notebooks/xps-13-dx13260/media-gallery/sky/laptop-xps-13-sky-dx13260-silver-gallery-1.psd"), DELL("xps-notebooks/xps-13-dx13260/media-gallery/sky/laptop-xps-13-sky-dx13260-silver-gallery-3.psd")],
    desc: "새롭게 돌아온 XPS 13. 미니멀한 알루미늄 디자인과 햅틱 터치패드, 하루 종일 가는 배터리가 특징입니다." },
  { brand: "DELL", category: "GAMING", name: "Alienware 16 Aurora", krw: 2490000, stock: 4, ram: 16, storage: 1000, cpu: "Intel Core 7 240H", gpu: "NVIDIA GeForce RTX 5060 8GB", size: 16, views: 580, daysAgo: 12,
    images: [DELL("alienware-notebooks/ac16250/media-gallery/laptop-alienware-ac16250-gallery-1.psd"), DELL("alienware-notebooks/ac16250/media-gallery/laptop-alienware-ac16250-gallery-2.psd")],
    desc: "에일리언웨어 감성을 합리적인 가격에. 16형 QHD+ 고주사율 화면과 RTX 5060으로 최신 게임을 쾌적하게 즐깁니다." },
  { brand: "DELL", category: "WORKSTATION", name: "Dell Pro Precision 5 16", krw: 4690000, stock: 2, ram: 32, storage: 1000, cpu: "Intel Core Ultra 7 (Series 2)", gpu: "NVIDIA RTX PRO 2000 Blackwell 8GB", size: 16, views: 150, daysAgo: 145,
    images: [DELL("dell-pro-precision/pw516261/media-gallery/laptop-precision-pro-16-pw516261-gray-gallery-2.psd")],
    desc: "16형 모바일 워크스테이션. 설계·시뮬레이션용 ISV 인증, 3년 온사이트 서비스 옵션 상담 가능합니다." },
  { brand: "DELL", category: "BUSINESS", name: "Dell Pro 14", krw: 1590000, stock: 9, ram: 16, storage: 512, cpu: "Intel Core Ultra 5 235U", gpu: "Intel Graphics", size: 14, views: 290, daysAgo: 125,
    images: [DELL("dell-pro/pc14250/media-gallery/notebook-dell-pro-pc14250-hd-fhd-gy-gallery-1.psd"), DELL("dell-pro/pc14250/media-gallery/notebook-dell-pro-pc14250-hd-fhd-gy-gallery-3.psd")],
    desc: "vPro 지원 기업용 14형. 화상 회의용 카메라·마이크 품질이 좋고 관리 기능이 풍부해 회사 일괄 구매에 적합합니다." },
  { brand: "DELL", category: "BUDGET", name: "Dell 14 (중고)", krw: 599000, stock: 2, ram: 16, storage: 512, cpu: "Intel Core 5 120U", gpu: "Intel Graphics", size: 14, condition: "USED", views: 330, daysAgo: 18,
    images: [DELL("dell/dc14250/mg/metal/sl/fpr/laptop-dc14250nt-fpr-metal-intel-sl-gallery-1.psd")],
    desc: "6개월 사용 중고, 생활 기스 약간. 배터리 성능 95%. 매장 점검 완료 후 3개월 보증으로 판매합니다." },

  // MSI
  { brand: "MSI", category: "GAMING", name: "Titan 18 HX AI", krw: 8490000, stock: 1, ram: 64, storage: 2000, cpu: "Intel Core Ultra 9 285HX", gpu: "NVIDIA GeForce RTX 5090 24GB", size: 18, views: 720, daysAgo: 25,
    images: [MSI("product_17374371246c57b388f76034802304e2a15ef10a2f")],
    desc: "18형 4K Mini LED, RTX 5090. 기계식 키보드까지 갖춘 MSI의 플래그십. 매장에서 직접 보고 구매하시길 권합니다." },
  { brand: "MSI", category: "GAMING", name: "Katana 15 (B13V, RTX 4060)", krw: 1490000, stock: 0, ram: 16, storage: 512, cpu: "Intel Core i7-13620H", gpu: "NVIDIA GeForce RTX 4060 8GB", size: 15.6, views: 1150, daysAgo: 108,
    images: [MSI("product_16924039845a4650eae389921acb63fc0f7e166f1f")],
    desc: "i7 + RTX 4060 조합의 인기 가성비 게이밍 노트북. 현재 품절이며 1월 중순 재입고 예정입니다." },

  // Acer
  { brand: "ACER", category: "ULTRABOOK", name: "Swift Go 14 (SFG14-73)", krw: 1190000, stock: 8, ram: 16, storage: 512, cpu: "Intel Core Ultra 5 125H", gpu: "Intel Arc Graphics", size: 14, views: 450, daysAgo: 118,
    images: [ACER("0-etailer-hero-acer-swift-go-14-sfg14-73-with-fingerprint-with-backlit-on-wp-ai-pure-silver-01")],
    desc: "2.8K OLED 화면, 1.3kg. 같은 사양 대비 저렴한 가격이 장점인 14형 울트라북입니다." },
  { brand: "ACER", category: "GAMING", name: "Predator Helios Neo 16 (PHN16-72)", krw: 1990000, stock: 6, ram: 16, storage: 1000, cpu: "Intel Core i7-14700HX", gpu: "NVIDIA GeForce RTX 4060 8GB", size: 16, views: 680, daysAgo: 92,
    images: [ACER("predator-helios-neo-16-phn16-72-4zone-backlit-on-wallpaper-win11-black-01")],
    desc: "16형 WQXGA 240Hz, i7-14700HX. 냉각 성능이 좋아 장시간 게임에도 성능이 안정적입니다." },
  { brand: "ACER", category: "BUDGET", name: "Aspire 3 (A315-24P)", krw: 549000, stock: 22, ram: 8, storage: 256, cpu: "AMD Ryzen 5 7520U", gpu: "AMD Radeon 610M", size: 15.6, views: 1240, daysAgo: 170,
    images: [ACER("acer-aspire-3-a315-24p-non-fingerprint-non-backlit-wallpaper-silver-01")],
    desc: "50만원대 입문용 노트북. 인강, 줌 수업, 문서 작업 위주라면 충분합니다. 신학기 학생 할인 문의 환영." },
  { brand: "ACER", category: "CHROMEBOOK", name: "Chromebook Plus 515 (CB515-2H)", krw: 549000, stock: 5, ram: 8, storage: 128, cpu: "Intel Core i3-1215U", gpu: "Intel UHD Graphics", size: 15.6, views: 170, daysAgo: 165,
    images: [ACER("acer-chromebook-plus-515-cb515-2h-2ht-backlit-on-wp-ui-steel-gray-01-2")],
    desc: "15.6형 대화면 크롬북 플러스. 숫자 키패드가 있어 스프레드시트 작업에도 편합니다." },

  // Microsoft
  { brand: "MICROSOFT", category: "ULTRABOOK", name: "Surface Laptop 13.8 (8th Edition)", krw: 2390000, stock: 6, ram: 16, storage: 512, cpu: "Snapdragon X2 Elite (12코어)", gpu: "Qualcomm Adreno", size: 13.8, views: 560, daysAgo: 14,
    images: [SURFACE("1pv3nsfRDHjgL19ykF7Ijd/597a444a26ce354466bfaa86006a434a/Surface_Laptop_1400_13-8inch_platinum_CMB.png"), SURFACE("21AXFZ0b30eqqyVfmoPQtO/fae49ad3febd8575a2903361f4ca814c/Surface_Laptop_300_Screen_Sizes_13-8_Platinum__3_.jpg")],
    desc: "120Hz 터치 디스플레이, 하루 종일 가는 배터리. 윈도우 Copilot+ PC의 기준이 되는 모델입니다. 플래티넘 색상." },
  { brand: "MICROSOFT", category: "OTHER", name: "Surface Pro 13 (12th Edition)", krw: 2090000, stock: 4, ram: 16, storage: 512, cpu: "Snapdragon X2 Plus (10코어)", gpu: "Qualcomm Adreno", size: 13, views: 430, daysAgo: 16,
    images: [SURFACE("6sMPw7w2uHaMM8DbecwYfQ/eee1674c98b9e87df3bd19dc3efa331b/Surface_Pro_301_Screen_Sizes_Hover_13_Platinum__4_.jpg"), SURFACE("1ufrvHFdoPNu0gfsuvy61A/d9e2812eef81329af04f1ffcf8737d9a/Surface_Pro_300_Screen_Sizes_13_Platinum__4_.jpg")],
    desc: "태블릿과 노트북을 하나로. 키보드(별매)를 붙이면 노트북, 떼면 태블릿으로 사용합니다. 슬림 펜 호환." },

  // Huawei
  { brand: "HUAWEI", category: "ULTRABOOK", name: "MateBook X Pro 2024 (병행수입)", krw: 2290000, stock: 2, ram: 32, storage: 1000, cpu: "Intel Core Ultra 7 155H", gpu: "Intel Arc Graphics", size: 14.2, condition: "USED", views: 260, daysAgo: 48,
    images: ["https://consumer.huawei.com/dam/content/dam/huawei-cbg-site/common/mkt/pdp/pc/matebook-x-pro-ultra-premium-edition/images/hero/huawei-matebook-x-pro-kv-2x.webp"],
    desc: "980g 초경량 3.1K OLED. 국내 정식 출시 제품이 아닌 병행수입 중고(사용 3개월)이며, 매장 자체 6개월 보증이 적용됩니다." },
];

/* ------------------------------------------------------------------- users */

const DISTRICTS = [
  "서울 마포구 월드컵북로 12길 8", "서울 강남구 역삼로 25길 14", "서울 송파구 올림픽로 35가길 10",
  "서울 관악구 신림로 59길 22", "서울 성동구 왕십리로 16길 5", "서울 서대문구 연세로 7안길 3",
  "서울 동작구 상도로 47길 11", "서울 광진구 능동로 13길 30", "서울 영등포구 국제금융로 6길 15",
  "서울 노원구 동일로 207길 9", "서울 은평구 연서로 29길 6", "서울 용산구 한강대로 40길 18",
];

const USERS: { nick: string; points: number; desc: string; daysAgo: number }[] = [
  { nick: "용산맥북러", points: 2380, desc: "맥북만 세 대째 쓰는 중", daysAgo: 160 },
  { nick: "판교개발자", points: 1920, desc: "백엔드 개발자, 씽크패드 덕후", daysAgo: 150 },
  { nick: "롤하는대학생", points: 1640, desc: "게이밍 노트북 찾는 중", daysAgo: 142 },
  { nick: "망원동디자이너", points: 1310, desc: "영상·디자인 프리랜서", daysAgo: 133 },
  { nick: "그램사랑", points: 1180, desc: "가벼운 노트북이 최고", daysAgo: 128 },
  { nick: "새벽코딩", points: 960, desc: "", daysAgo: 120 },
  { nick: "성수카페노마드", points: 870, desc: "카페에서 일하는 마케터", daysAgo: 111 },
  { nick: "신림공시생", points: 740, desc: "인강용 노트북 구매", daysAgo: 104 },
  { nick: "여의도직장인", points: 650, desc: "", daysAgo: 97 },
  { nick: "건대새내기", points: 520, desc: "26학번 컴공", daysAgo: 88 },
  { nick: "홍대뮤지션", points: 430, desc: "로직으로 작곡해요", daysAgo: 80 },
  { nick: "노원엄마", points: 380, desc: "아이 학습용 크롬북 구매", daysAgo: 71 },
  { nick: "배그고수", points: 300, desc: "", daysAgo: 63 },
  { nick: "연희동작가", points: 260, desc: "글 쓰는 사람", daysAgo: 55 },
  { nick: "상도동대학원생", points: 210, desc: "논문은 서피스로", daysAgo: 46 },
  { nick: "테크리뷰어K", points: 170, desc: "", daysAgo: 37 },
  { nick: "은평주부", points: 120, desc: "", daysAgo: 29 },
  { nick: "삼성맨", points: 80, desc: "갤럭시북 유저", daysAgo: 20 },
  { nick: "출장많은영업왕", points: 40, desc: "", daysAgo: 11 },
  { nick: "오늘가입함", points: 0, desc: "", daysAgo: 2 },
];

/* -------------------------------------------------------------------- main */

async function removeSeed() {
  // Sample laptops that are part of an order are kept, so order history stays whole.
  const items = await prisma.laptop.deleteMany({ where: { seedTag: SEED_TAG, orderItems: { none: {} } } });
  const members = await prisma.member.deleteMany({ where: { seedTag: SEED_TAG, orders: { none: {} } } });
  console.log(`Removed ${items.count} sample laptops and ${members.count} sample members.`);
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  await removeSeed();
  if (process.argv.includes("--remove")) return;

  const now = Date.now();
  const items = LAPTOPS.map((l, i) => {
    const when = new Date(now - l.daysAgo * DAY - i * 37 * 60 * 1000);
    return {
      laptopStatus: "PROCESS" as const,
      laptopBrand: l.brand as never,
      laptopCategory: l.category as never,
      laptopName: l.name,
      // Stored in USD; the shop charges round(usd * rate / 1000) * 1000 KRW.
      laptopPrice: Math.round((l.krw / KRW_PER_USD) * 100) / 100,
      laptopLeftCount: l.stock,
      laptopRam: l.ram,
      laptopStorage: l.storage,
      laptopCondition: l.condition ?? "NEW",
      laptopDesc: l.desc,
      laptopImages: l.images,
      laptopCpu: l.cpu,
      laptopGpu: l.gpu,
      laptopDisplaySize: l.size,
      laptopViews: l.views,
      seedTag: SEED_TAG,
      createdAt: when,
      updatedAt: when,
    };
  });

  const salt = await bcrypt.genSalt();
  const members = await Promise.all(USERS.map(async (u, i) => {
    const street = DISTRICTS[i % DISTRICTS.length];
    const city = street.split(" ").slice(0, 2).join(" ");
    const when = new Date(now - u.daysAgo * DAY);
    return {
      memberType: "USER" as const,
      memberStatus: "ACTIVE" as const,
      memberNick: u.nick,
      // 010-0000-xxxx is never issued in Korea, so these can't reach a real person.
      memberPhone: `010-0000-${String(1001 + i).padStart(4, "0")}`,
      memberPassword: await bcrypt.hash(crypto.randomBytes(18).toString("base64url"), salt),
      memberPoints: u.points,
      memberAddress: street,
      memberDesc: u.desc,
      address: [{ label: "집", street, city, isDefault: true }],
      seedTag: SEED_TAG,
      createdAt: when,
      updatedAt: when,
    };
  }));

  // skipDuplicates: rows kept above (because they have orders) are left as they are.
  const addedItems = await prisma.laptop.createMany({ data: items, skipDuplicates: true });
  const addedMembers = await prisma.member.createMany({ data: members, skipDuplicates: true });
  console.log(`Inserted ${addedItems.count} sample laptops and ${addedMembers.count} sample members (tag ${SEED_TAG}).`);
}

if (require.main === module) {
  main()
    .catch((err) => { console.error(err); process.exitCode = 1; })
    .finally(async () => {
      await prisma.$disconnect();
      await pool.end();
    });
}

export { LAPTOPS, USERS, SEED_TAG };
