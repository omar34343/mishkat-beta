// صفة العمرة والحج
import { HAJJ } from '../data/hajj.js';
import { renderGuide } from '../core/guide.js';
import { t } from '../core/i18n.js';
export async function mount(view, ctx) {
  renderGuide(view, {
    title: t('hajj'), sub: 'المناسك خطوة بخطوة من المواقيت والإحرام حتى طواف الوداع، مع التنبيه على الأخطاء الشائعة', data: HAJJ, key: 'hajjTab', arg: ctx.arg,
    simLink: (id) => id === 'umrah' || id === 'mawaqit' ? `<a class="btn primary" href="#sim3d-umrah">⬢ عِش العمرة بمحاكاة ثلاثية الأبعاد</a>` : id === 'hajj' ? `<a class="btn primary" href="#sim3d-hajj">⬢ عِش الحج بمحاكاة ثلاثية الأبعاد</a>` : '',
  });
}
