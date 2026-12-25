import { handleForm, type Context, type Env } from './form-post';
import { inquiryForm } from './inquiry';
import { answerWithPart, isLessonVideo, withoutRange } from './media-range';

export default {
  async fetch(request: Request, env: Env, context: Context): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === inquiryForm.path) return handleForm(inquiryForm, request, env, context);
    if (isLessonVideo(pathname)) return answerWithPart(request, await env.ASSETS.fetch(withoutRange(request)));
    return env.ASSETS.fetch(request);
  },
};
