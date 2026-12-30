export type SkipReason = 'secret' | 'binary' | 'lockfile' | 'minified' | 'large'
export type Format = 'markdown' | 'xml'
export interface SourceFile { path: string; file: File }
export interface Finding { type: string; line: number }
export interface Processed { path: string; text: string; tokens: number; findings: Finding[]; error?: string }
export interface Entry extends SourceFile { reason: SkipReason | null }
