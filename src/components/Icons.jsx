// Centralized Heroicons re-exports for the app
// Using outline variants for iOS-style appearance
export {
  HomeIcon,
  BookOpenIcon,
  BookmarkIcon,
  StarIcon,
  Cog6ToothIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  PlusIcon,
  XMarkIcon,
  PencilIcon,
  TrashIcon,
  LinkIcon,
  ArrowDownTrayIcon,
  ArrowUpTrayIcon,
  FolderIcon,
  ChartBarIcon,
  UserIcon,
  UserGroupIcon,
  MagnifyingGlassIcon,
  ArrowLeftIcon,
  ArrowUturnLeftIcon,
  FunnelIcon,
  ArrowPathIcon,
  DocumentTextIcon,
  WrenchIcon,
  ClockIcon,
  ArchiveBoxIcon,
  FolderOpenIcon,
  CheckIcon,
  HeartIcon,
  SparklesIcon,
  // New icons for emoji replacements
  InformationCircleIcon,
  LockClosedIcon,
  CameraIcon,
  CalendarDaysIcon,
  GiftIcon,
  UsersIcon,
  PencilSquareIcon,
  BuildingLibraryIcon,
  ChatBubbleBottomCenterTextIcon,
  ClipboardDocumentListIcon,
  DocumentArrowDownIcon,
  DocumentArrowUpIcon,
  TableCellsIcon,
  EyeIcon,
  ShieldCheckIcon,
  ChevronRightIcon,
  HandRaisedIcon,
  MapPinIcon,
  ChevronDownIcon,
  NewspaperIcon,
  ShareIcon,
  VideoCameraIcon,
  PlayIcon,
  FilmIcon,
  ArrowsPointingOutIcon,
} from '@heroicons/react/24/outline'

// Custom tree icon (no Heroicons equivalent)
export function TreeIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-6m0 0c-2.5 0-5-2-5-5s2-4 3.5-5.5C11.5 3.5 12 2 12 2s.5 1.5 1.5 2.5S17 6 17 10s-2.5 5-5 5z" />
    </svg>
  )
}

// Custom church icon (no Heroicons equivalent for ⛪)
export function ChurchIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 2v3m0 0l3 3H9l3-3zM4 22V10l8-2 8 2v12H4zm4 0v-5h8v5" />
    </svg>
  )
}

// Custom cross icon for death/falecimento (✝️)
export function CrossIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v18M7 7h10" />
    </svg>
  )
}

// Custom couple icon for 💑 Cônjuge
export function CoupleIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5C10.5 3 8 3.5 7 5s-.5 4 1 5.5l4 4 4-4c1.5-1.5 2-4 1-5.5S13.5 3 12 4.5z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 18a3 3 0 106 0m-3-3v3m4.5 0a3 3 0 106 0m-3-3v3" />
    </svg>
  )
}

// Custom ring icon for 💍 casamento
export function RingIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <circle cx="12" cy="14" r="6" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 4l3 4 3-4M10 4h4" />
    </svg>
  )
}

// Custom baby icon for 👶 batismos
export function BabyIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <circle cx="12" cy="8" r="4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 22H9c0-3 1.5-5.5 3-6.5 1.5 1 3 3.5 3 6.5z" />
    </svg>
  )
}

// Custom coffin icon for ⚰️ óbitos
export function CoffinIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 3l-3 7v7l3 4h10l3-4v-7l-3-7H7zm5 5v6m-2-3h4" />
    </svg>
  )
}

// Custom family icon for 👨‍👩
export function FamilyIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <circle cx="8" cy="6" r="2.5" />
      <circle cx="16" cy="6" r="2.5" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 17v-2a4 4 0 014-4h0a4 4 0 014 4v2m0-2a4 4 0 014-4h0a4 4 0 014 4v2" />
    </svg>
  )
}

// Custom elders icon for 👴👵
export function EldersIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <circle cx="8" cy="5" r="2" />
      <circle cx="16" cy="5" r="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 22v-4a3 3 0 013-3h0a3 3 0 013 3v4m3-4a3 3 0 013-3h0a3 3 0 013 3v4M6 10c0-1 .5-2 2-2m8 0c1.5 0 2 1 2 2" />
    </svg>
  )
}

// Custom birthday cake icon for 🎂
export function CakeIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 2v4m-5 4h10a2 2 0 012 2v8a2 2 0 01-2 2H7a2 2 0 01-2-2v-8a2 2 0 012-2zm-2 7h14M12 5a1 1 0 100-2 1 1 0 000 2z" />
    </svg>
  )
}

// Custom horizontal (landscape) tree icon
export function LandscapeTreeIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h6m6-4h6m-6 8h6M9 12c0-2 2-4 4-4m-4 4c0 2 2 4 4 4" />
    </svg>
  )
}

// Custom vertical (pedigree) tree icon
export function VerticalTreeIcon({ className, style }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className} style={style}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-6m-4-6V3m8 6V3M8 9c0 2 2 4 4 4m0 0c2 0 4-2 4-4" />
    </svg>
  )
}
