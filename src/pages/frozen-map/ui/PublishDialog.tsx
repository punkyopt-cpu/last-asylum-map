import {CheckCircle2, CloudUpload, ExternalLink, KeyRound} from 'lucide-react'
import {useState} from 'react'

import {APP_CONFIG} from '@/shared/config'
import {Button} from '@/shared/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/shared/ui/dialog'
import {Input} from '@/shared/ui/input'
import {Label} from '@/shared/ui/label'

interface PublishDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    isPublishing: boolean
    onPublish: (token: string) => Promise<{ok: boolean; error?: string}>
}

function readStoredToken(): string {
    try {
        return window.sessionStorage.getItem(APP_CONFIG.tokenSessionKey) ?? ''
    } catch {
        return ''
    }
}

/**
 * Диалог публикации текущего распределения городов в `data/plan.json`
 * на GitHub через Fine-grained Personal Access Token (хранится только в sessionStorage).
 */
export function PublishDialog({open, onOpenChange, isPublishing, onPublish}: PublishDialogProps) {
    const [token, setToken] = useState<string>(readStoredToken)
    const [error, setError] = useState<string | null>(null)
    const [success, setSuccess] = useState(false)

    const handleSubmit = async () => {
        setError(null)
        setSuccess(false)
        try {
            window.sessionStorage.setItem(APP_CONFIG.tokenSessionKey, token.trim())
        } catch {
            // Игнорируем ограничения приватного режима
        }
        const result = await onPublish(token)
        if (result.ok) {
            setSuccess(true)
        } else {
            setError(result.error ?? 'Не удалось опубликовать карту.')
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CloudUpload className="text-primary size-5" />
                        Опубликовать карту для всех
                    </DialogTitle>
                    <DialogDescription>
                        Сохранит текущее распределение в{' '}
                        <code>
                            {APP_CONFIG.github.owner}/{APP_CONFIG.github.repo}/
                            {APP_CONFIG.github.planFilePath}
                        </code>
                        . Все игроки на главной странице <code>/</code> сразу увидят обновления.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-3">
                    <div className="space-y-1.5">
                        <Label htmlFor="gh-pat-input" className="inline-flex items-center gap-1.5">
                            <KeyRound className="text-muted-foreground size-3.5" />
                            GitHub Fine-grained Token (Contents: Read & Write)
                        </Label>
                        <Input
                            id="gh-pat-input"
                            type="password"
                            value={token}
                            onChange={(e) => {
                                setToken(e.target.value)
                                setSuccess(false)
                                setError(null)
                            }}
                            placeholder="github_pat_..."
                            autoComplete="off"
                        />
                        <p className="text-muted-foreground text-[11px]">
                            Токен хранится только в текущей вкладке браузера (sessionStorage) и
                            никуда кроме GitHub API не отправляется.{' '}
                            <a
                                href="https://github.com/settings/personal-access-tokens/new"
                                target="_blank"
                                rel="noreferrer"
                                className="text-primary inline-flex items-center gap-0.5 underline"
                            >
                                Создать токен
                                <ExternalLink className="size-3" />
                            </a>
                        </p>
                    </div>

                    {error && (
                        <div className="border-destructive/50 bg-destructive/15 rounded-md border px-3 py-2 text-xs text-red-200">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
                            <span>
                                Карта опубликована! Главная страница `/` уже показывает актуальные
                                данные.
                            </span>
                        </div>
                    )}
                </div>

                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Закрыть
                    </Button>
                    <Button
                        type="button"
                        disabled={isPublishing || token.trim().length === 0}
                        onClick={() => void handleSubmit()}
                        className="gap-1.5"
                    >
                        <CloudUpload className="size-4" />
                        {isPublishing ? 'Публикация...' : 'Опубликовать'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
