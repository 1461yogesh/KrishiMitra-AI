let authPage = 'login'
let recoveryReady = false
function authMessage(message) {
  const box = $('#authmsg')
  if (box) box.textContent = message
}
function authError(error) {
  const msg = error?.message || String(error)
  if (/rate.limit|too many|seconds/i.test(msg))
    return t(
      'Too many requests. Wait before retrying. Check email limits if this persists.|बहुत अनुरोध हुए। थोड़ा रुकें और ईमेल सीमा जाँचें।',
    )
  if (/captcha/i.test(msg))
    return t(
      'Complete the security check and retry.|सुरक्षा जाँच फिर पूरी करें।',
    )
  if (/email not confirmed/i.test(msg))
    return t(
      'Confirm your email or request another confirmation below.|ईमेल की पुष्टि करें या नया लिंक माँगें।',
    )
  if (/sending.*email|smtp/i.test(msg))
    return t(
      'Email could not be sent. Please try later.|ईमेल नहीं गया। थोड़ी देर में फिर कोशिश करें।',
    )
  return msg
}
function clearChallenge() {
  if (widget !== null && window.turnstile) turnstile.remove(widget)
  widget = null
  captcha = ''
}
function challenge() {
  if (!cfg.captcha) return
  const el = $('#captcha')
  const show = () => {
    if (!el.isConnected || widget !== null) return
    widget = turnstile.render(el, {
      sitekey: cfg.captcha,
      callback: (value) => {
        captcha = value
      },
      'expired-callback': () => {
        captcha = ''
      },
      'error-callback': () => {
        captcha = ''
        authMessage(
          'Security check failed. Check the allowed hostname and connection.',
        )
      },
    })
  }
  if (window.turnstile) return show()
  let script = $('#challengeScript')
  if (!script) {
    script = document.createElement('script')
    script.id = 'challengeScript'
    script.src =
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onerror = () => {
      script.remove()
      authMessage('Security check unavailable. Reopen this form to retry.')
    }
    document.head.append(script)
  }
  script.addEventListener('load', show, { once: true })
}
function authView(kind = 'login', message = '') {
  const email = $('#email')?.value || ''
  clearChallenge()
  mode = 'auth'
  $('nav').innerHTML = ''
  $('footer').textContent = ''
  authPage = kind
  const titles = {
    login: 'Sign in|लॉग इन',
    signup: 'Create account|खाता बनाएं',
    reset: 'Send reset link|पासवर्ड बदलने का लिंक भेजें',
    resend: 'Resend confirmation|पुष्टि ईमेल फिर भेजें',
    change: 'Save new password|नया पासवर्ड सहेजें',
  }
  const changing = kind === 'change'
  const login = kind === 'login'
  const repeat = changing || kind === 'signup'
  main.innerHTML = `<article class="auth"><h2>${t(titles[kind])}</h2>
    <form id="login">
    ${changing ? '' : '<label>Email<input id="email" type="email" required autocomplete="email"></label>'}
    ${login || repeat ? `<label>${t('Password|पासवर्ड')}<input id="password" type="password" required minlength="${login ? 1 : 8}" autocomplete="${login ? 'current' : 'new'}-password"></label>` : ''}
    ${repeat ? '<label>' + t('Confirm password · minimum 8 characters|फिर से भरें · कम से कम 8 अक्षर') + '<input id="repeat" type="password" required minlength="8" autocomplete="new-password"></label>' : ''}
    <div id="captcha"></div><button class="primary" id="submitAuth">${t(titles[kind])}</button>
    </form><p role="status" id="authmsg"></p>
    ${login ? btn(titles.signup, "authView('signup')") + btn('Forgot password?|पासवर्ड भूल गए?', "authView('reset')") + btn(titles.resend, "authView('resend')") + btn('Continue with Google', 'googleLogin()') : ''}
    ${changing ? btn('Cancel and sign out|रद्द करें', 'logout()') : login ? btn('Back|वापस', 'landing()') : btn('Back to sign in|लॉग इन पर लौटें', 'authView()')}
    </article>`
  if (!changing) {
    $('#email').value = email
    challenge()
  }
  authMessage(message)
  $('#login').onsubmit = submitAuth
}
async function submitAuth(e) {
  e.preventDefault()
  const kind = authPage
  const button = $('#submitAuth')
  if (button.disabled) return
  const email = $('#email')?.value.trim()
  const password = $('#password')?.value
  if ($('#repeat') && password !== $('#repeat').value)
    return authMessage(t('Passwords do not match.|दोनों पासवर्ड अलग हैं।'))
  if (kind !== 'change' && cfg.captcha && !captcha)
    return authMessage(
      t('Complete the security check.|सुरक्षा जाँच पूरी करें।'),
    )
  button.disabled = true
  authMessage(t('Please wait…|कृपया रुकें…'))
  const api = client.auth
  const root = location.origin + '/'
  const options = { captchaToken: captcha || undefined }
  try {
    let result
    if (kind === 'change') {
      if (!recoveryReady) throw Error('Request a fresh password link.')
      result = await api.updateUser({ password })
      if (result.error) throw result.error
      recoveryReady = false
      const out = await api.signOut({ scope: 'local' })
      if (out.error)
        return authMessage(
          'Password changed. Sign out before leaving this browser.',
        )
      return authView(
        'login',
        t('Password changed. Sign in again.|पासवर्ड बदल गया। फिर लॉग इन करें।'),
      )
    }
    if (kind === 'reset')
      result = await api.resetPasswordForEmail(email, {
        ...options,
        redirectTo: root + '?recover=1',
      })
    if (kind === 'resend')
      result = await api.resend({
        type: 'signup',
        email,
        options: { ...options, emailRedirectTo: root },
      })
    if (kind === 'signup')
      result = await api.signUp({
        email,
        password,
        options: { ...options, emailRedirectTo: root },
      })
    if (kind === 'login')
      result = await api.signInWithPassword({ email, password, options })
    if (result.error) throw result.error
    if (result.data?.session) return location.replace(root)
    authView(
      'login',
      kind === 'reset'
        ? t(
            'If eligible, check your inbox and spam. Open the newest link in this browser.|ईमेल और स्पैम देखें। सबसे नया लिंक इसी ब्राउज़र में खोलें।',
          )
        : t(
            'Check your inbox and spam for confirmation. Already registered? Sign in or reset your password.|पुष्टि के लिए ईमेल और स्पैम देखें। पुराना खाता हो तो लॉग इन करें या पासवर्ड बदलें।',
          ),
    )
  } catch (err) {
    authMessage(authError(err))
  } finally {
    button.disabled = false
    if (button.isConnected && widget !== null) {
      captcha = ''
      turnstile.reset(widget)
    }
  }
}
async function googleLogin() {
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: location.origin + '/' },
  })
  if (error) authMessage(authError(error))
}
async function finishLink(query, fragment) {
  const token = fragment.get('token_hash')
  const type = fragment.get('type')
  const recovery = query.get('recover') === '1' || type === 'recovery'
  const code = query.get('code')
  if (
    !(token || code || recovery || query.has('error') || fragment.has('error'))
  )
    return false
  history.replaceState(null, '', '/')
  try {
    let result
    if (token && ['signup', 'recovery', 'email'].includes(type))
      result = await client.auth.verifyOtp({ type, token_hash: token })
    else if (code) result = await client.auth.exchangeCodeForSession(code)
    if (!result || result.error || !result.data?.session)
      throw Error('Invalid callback')
    session = result.data.session
    if (recovery) {
      recoveryReady = true
      authView('change')
    } else await enter()
  } catch {
    authView(
      recovery ? 'reset' : 'login',
      t(
        'This link failed or expired. Request a new link and open it in the same browser. For Google, retry sign-in.|लिंक अमान्य या पुराना है। नया लिंक इसी ब्राउज़र में खोलें। Google लॉग इन फिर आज़माएं।',
      ),
    )
  }
  return true
}
