/** AryaCode occupants for the generic browser-brand slots, plus upstream's blank-home whale layer. */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import { PixelWhale } from './home-whale/PixelWhale.tsx'
import { OfficialBrandMark, OfficialBrandName } from './Brand.tsx'

/** Required services: the UI slot registry, and `theme`, whose owner publishes the `useTheme` prop the whale reads. */
export const inject = ['slots', 'theme']

/**
 * Fill the brand slots with the AryaCode mark and wordmark, and keep upstream's
 * whale as the blank-home feedback layer.
 *
 * The upstream name occupant draws DeepSeek's wordmark artwork, so AryaCode claims
 * that slot with its own rather than leaving it to the shell's fallback.
 *
 * Upstream registers the brand occupants only under the `official` build profile,
 * which is why a non-official build lost its branding and kept only the whale.
 * AryaCode is the product in every build it produces, so all four registrations
 * are unconditional.
 *
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.slots.inject('conversation.hero.frame', () => ctx.slots.register({
    name: 'conversation.hero.frame',
    id: 'pixel-whale',
  }, PixelWhale))
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', () =>
      ctx.slots.inject('conversation.hero.brand.mark', function* () {
        yield ctx.slots.register({ name: 'sidebar.brand.mark' }, OfficialBrandMark)
        yield ctx.slots.register({ name: 'sidebar.brand.name' }, OfficialBrandName)
        yield ctx.slots.register({ name: 'conversation.hero.brand.mark', inject: () => ({ size: 34 }) }, OfficialBrandMark)
      })))
}
