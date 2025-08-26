export enum PrismaErrorType {
  ValidationError = 'PrismaClientValidationError'
}

export enum FilterKeys {
  NAME = 'name',
  STATUS = 'status'
}

export enum StatusType {
  Active = 'active',
  Draft = 'draft',
  Scheduled = 'scheduled',
  Inactive = 'inactive'
}

export enum GameType {
  TreasureBox = '3-treasure box',
  BlindBox = '3-blind box',
  BreakThe3DTreausreBox = 'break the 3d treasure box',
  ScratchTheCard = 'scratch the card'
}

export enum PrizeType {
  Coupon = 'coupon',
  FreeProduct = 'free product',
  CustomPrize = 'custom prize',
  NoPrize = 'no prize'
}

export enum WinningProbabilityMode {
  Percentage = 'percentage',
  GameCreditCount = 'game credit count'
}

export enum ToneValue {
  Info = "info",
  Success = "success",
  Warning = "warning",
  Critical = "critical",
  Attention = "attention",
  New = "new",
  Magic = "magic",
  InfoStrong = "info-strong",
  SuccessStrong = "success-strong",
  WarningStrong = "warning-strong",
  CriticalStrong = "critical-strong",
  AttentionStrong = "attention-strong",
  ReadOnly = "read-only",
  Enabled = "enabled"
}

export enum AcceptedFileType {
  JPEG = 'image/jpeg',
  PNG = 'image/png',
}

export enum FileUploadType {
  Image = 'Image',
}

export enum FileUploadStatus {
  FAILED = 'FAILED',
  PROCESSING = 'PROCESSING',
  READY = 'READY',
  UPLOADED = 'UPLOADED'
}
