import { Request, Response } from 'express';
import * as NewsletterService from '../service/Newsletter.Service';
import * as EmailMarketingRepository from '../repository/EmailMarketing.Repository';

export async function subscribe(req: Request, res: Response) {
    try {
        res.status(201).json(await NewsletterService.subscribe(req.body));
    } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'EMAIL_INVALIDO') {
            return res.status(400).json({ error: 'Digite um e-mail válido.' });
        }
        console.error('Falha ao inscrever na newsletter:', err);
        res.status(500).json({ error: 'Não foi possível concluir a inscrição. Tente de novo.' });
    }
}

// Link "Não quero mais receber novidades" dos e-mails de marketing. O token
// (um por e-mail enviado) diz quem e: ninguem descadastra outra pessoa
// digitando o e-mail dela.
export async function descadastrarPorToken(req: Request, res: Response) {
    const token = String(req.body?.token ?? '').trim();
    if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) {
        return res.status(400).json({ error: 'Link de descadastro inválido.' });
    }
    try {
        const email = await EmailMarketingRepository.descadastrarPorToken(token);
        if (!email) return res.status(404).json({ error: 'Link de descadastro inválido ou antigo.' });
        res.json({ ok: true });
    } catch (err) {
        console.error('Falha no descadastro por link:', err);
        res.status(500).json({ error: 'Não foi possível cancelar agora. Tente de novo.' });
    }
}

export async function unsubscribe(req: Request, res: Response) {
    try {
        res.json(await NewsletterService.unsubscribe(req.body));
    } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'EMAIL_INVALIDO') {
            return res.status(400).json({ error: 'Digite um e-mail válido.' });
        }
        console.error('Falha ao descadastrar da newsletter:', err);
        res.status(500).json({ error: 'Não foi possível cancelar a inscrição. Tente de novo.' });
    }
}
