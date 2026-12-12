import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Boxes,
  Check,
  CircleDollarSign,
  ClipboardList,
  Home,
  MessageCircle,
  Package,
  Send,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from 'lucide-react'
import { fetchVisitorFeedback, submitVisitorFeedback } from '../utils/api'
import messageCenterIllustration from '../images/message center.jpg'

const features = [
  {
    icon: Boxes,
    title: 'Inventory, in control',
    description: 'Keep product details and stock levels organized, and spot items that need attention.',
    tone: 'blue',
  },
  {
    icon: ClipboardList,
    title: 'Sales made simpler',
    description: 'Create invoices, record purchases, and keep customer transactions together.',
    tone: 'violet',
  },
  {
    icon: BarChart3,
    title: 'See the bigger picture',
    description: 'Use clear reports to understand sales, purchases, and how your business is moving.',
    tone: 'green',
  },
]

const bars = [34, 48, 41, 63, 52, 72, 59, 83, 68, 91, 74, 100]

export default function Landing() {
  const [visitorFeedback, setVisitorFeedback] = useState([])
  const [feedbackLoadError, setFeedbackLoadError] = useState('')
  const [feedbackStatus, setFeedbackStatus] = useState(null)
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false)
  const [rating, setRating] = useState(0)

  useEffect(() => {
    let isCurrent = true
    fetchVisitorFeedback()
      .then(items => {
        if (isCurrent) setVisitorFeedback(items)
      })
      .catch(() => {
        if (isCurrent) setFeedbackLoadError('Feedback could not be loaded right now.')
      })

    return () => {
      isCurrent = false
    }
  }, [])

  const ratedFeedback = visitorFeedback.filter(item => item.rating)
  const averageRating = ratedFeedback.length
    ? visitorFeedback.reduce((sum, item) => sum + (Number(item.rating) || 0), 0) /
      ratedFeedback.length
    : null

  async function handleFeedbackSubmit(event) {
    event.preventDefault()
    setFeedbackStatus(null)
    setIsSubmittingFeedback(true)
    const form = event.currentTarget
    const formData = new FormData(form)

    try {
      const savedFeedback = await submitVisitorFeedback({
        name: formData.get('name'),
        email: formData.get('email'),
        rating: rating || undefined,
        message: formData.get('message'),
      })
      setVisitorFeedback(items => [savedFeedback, ...items])
      setFeedbackLoadError('')
      setFeedbackStatus({ type: 'success', text: 'Thanks for sharing! Your message is now visible to visitors.' })
      setRating(0)
      form.reset()
    } catch (error) {
      setFeedbackStatus({ type: 'error', text: error.message || 'Your message could not be sent. Please try again.' })
    } finally {
      setIsSubmittingFeedback(false)
    }
  }

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-header-inner">
          <Link to="/" className="landing-brand" aria-label="EasyInventory home">
            <span className="landing-brand-mark"><Boxes size={21} strokeWidth={2.2} /></span>
            <span>Easy<span>Inventory</span></span>
          </Link>

          <nav className="landing-nav" aria-label="Main navigation">
            <Link to="/" className="landing-home-link"><Home size={14} /> Home</Link>
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#visitor-feedback">Feedback</a>
          </nav>

          <div className="landing-header-actions">
            <Link to="/login" className="landing-login-link">Sign in</Link>
            <Link to="/register" className="landing-button landing-button-small">
              Get started <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-glow landing-hero-glow-one" />
          <div className="landing-hero-glow landing-hero-glow-two" />
          <div className="landing-hero-inner">
            <div className="landing-hero-copy">
              <div className="landing-eyebrow landing-animate">
                <span className="landing-eyebrow-dot" />
                INVENTORY, WITHOUT THE GUESSWORK
              </div>
              <h1 className="landing-animate landing-delay-1">
                Run your stock.
                <span> Grow your business.</span>
              </h1>
              <p className="landing-hero-description landing-animate landing-delay-2">
                Keep products, sales, purchases, and customers in one clear place.
                Spend less time searching through records and more time moving forward.
              </p>
              <div className="landing-hero-actions landing-animate landing-delay-3">
                <Link to="/register" className="landing-button">
                  Create your account <ArrowRight size={17} />
                </Link>
                <a href="#features" className="landing-secondary-link">
                  Explore features <ArrowUpRight size={16} />
                </a>
              </div>
              <div className="landing-proof landing-animate landing-delay-3">
                <span className="landing-proof-icon"><Check size={14} /></span>
                Simple setup <span className="landing-proof-divider">·</span> One organized workspace
              </div>
            </div>

            <div className="landing-preview-wrap landing-animate landing-delay-2">
              <div className="landing-preview-orbit landing-preview-orbit-one" />
              <div className="landing-preview-orbit landing-preview-orbit-two" />
              <div className="landing-dashboard-preview">
                <div className="landing-preview-topbar">
                  <div className="landing-preview-brand">
                    <span className="landing-preview-brand-icon"><Boxes size={15} /></span>
                    <span>Workspace</span>
                  </div>
                  <span className="landing-preview-period">DEMO PREVIEW</span>
                </div>

                <div className="landing-preview-heading">
                  <div>
                    <p className="landing-preview-kicker">MONDAY, OCTOBER 21</p>
                    <h2>Good morning 👋</h2>
                    <p>Here’s what’s happening with your business.</p>
                  </div>
                  <span className="landing-preview-avatar">A</span>
                </div>

                <div className="landing-metric-grid">
                  <div className="landing-metric-card">
                    <span className="landing-metric-icon landing-metric-blue"><CircleDollarSign size={16} /></span>
                    <span className="landing-metric-label">Total sales</span>
                    <strong>₹82,450</strong>
                    <span className="landing-metric-change"><TrendingUp size={12} /> 12.8% <small>vs last month</small></span>
                  </div>
                  <div className="landing-metric-card">
                    <span className="landing-metric-icon landing-metric-violet"><Package size={16} /></span>
                    <span className="landing-metric-label">Products</span>
                    <strong>1,284</strong>
                    <span className="landing-metric-subtext">Across all categories</span>
                  </div>
                </div>

                <div className="landing-chart-card">
                  <div className="landing-chart-heading">
                    <div><strong>Sales overview</strong><span>Revenue across the year</span></div>
                    <span className="landing-chart-legend"><i /> Sales</span>
                  </div>
                  <div className="landing-chart" role="img" aria-label="Decorative sample bar chart showing monthly sales">
                    <div className="landing-chart-grid">
                      <span>₹80k</span><span>₹60k</span><span>₹40k</span><span>₹20k</span>
                    </div>
                    <div className="landing-chart-bars">
                      {bars.map((height, index) => (
                        <span
                          key={index}
                          className={index === 9 ? 'landing-chart-bar landing-chart-bar-highlight' : 'landing-chart-bar'}
                          style={{ '--bar-height': `${height}%`, '--bar-delay': `${index * 45}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="landing-chart-months"><span>Jan</span><span>Mar</span><span>May</span><span>Jul</span><span>Sep</span><span>Dec</span></div>
                </div>

                <div className="landing-preview-footer">
                  <span><span className="landing-online-dot" /> All systems organized</span>
                  <span>Updated just now</span>
                </div>
              </div>

              <div className="landing-float-card landing-float-stock">
                <span className="landing-float-icon"><ShoppingCart size={16} /></span>
                <span><strong>Stock alert</strong><small>Review low-stock items</small></span>
                <ArrowUpRight size={15} />
              </div>
              <div className="landing-float-card landing-float-users">
                <span className="landing-float-users-icon"><Users size={16} /></span>
                <span><strong>Your business</strong><small>All in one place</small></span>
                <ShieldCheck size={16} className="landing-float-check" />
              </div>
            </div>
          </div>
          <div className="landing-hero-bottom">
            <span>BUILT FOR DAY-TO-DAY BUSINESS</span>
            <div><span>PRODUCTS</span><i /><span>SALES</span><i /><span>CUSTOMERS</span><i /><span>REPORTS</span></div>
          </div>
        </section>

        <section className="landing-features" id="features">
          <div className="landing-section-heading">
            <span className="landing-section-eyebrow"><Sparkles size={14} /> ONE WORKSPACE, LESS FRICTION</span>
            <h2>Everything you need to stay on top of business.</h2>
            <p>Bring your everyday inventory workflows together in one straightforward workspace.</p>
          </div>
          <div className="landing-feature-grid">
            {features.map((feature, index) => {
              const Icon = feature.icon
              return (
                <article className={`landing-feature-card landing-feature-${feature.tone}`} key={feature.title}>
                  <span className="landing-feature-icon"><Icon size={21} strokeWidth={1.9} /></span>
                  <span className="landing-feature-number">0{index + 1}</span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <span className="landing-feature-arrow"><ArrowUpRight size={17} /></span>
                </article>
              )
            })}
          </div>
        </section>

        <section className="landing-workflow" id="how-it-works">
          <div className="landing-workflow-copy">
            <span className="landing-section-eyebrow"><span className="landing-eyebrow-dot" /> GET STARTED IN MINUTES</span>
            <h2>A clearer way to keep business moving.</h2>
            <p>Create your workspace, add your products, and start recording the work you do every day.</p>
            <Link to="/register" className="landing-button landing-button-light">
              Start with EasyInventory <ArrowRight size={17} />
            </Link>
          </div>
          <div className="landing-workflow-steps">
            <div className="landing-step">
              <span className="landing-step-number">01</span>
              <div><strong>Set up your workspace</strong><p>Add your business details and preferences.</p></div>
            </div>
            <div className="landing-step">
              <span className="landing-step-number">02</span>
              <div><strong>Bring in your products</strong><p>Organize your items and keep stock up to date.</p></div>
            </div>
            <div className="landing-step">
              <span className="landing-step-number">03</span>
              <div><strong>Track the day-to-day</strong><p>Record sales, purchases, and customer activity.</p></div>
            </div>
          </div>
        </section>

        <section className="landing-feedback" id="visitor-feedback">
          <div className="landing-section-heading">
            <span className="landing-section-eyebrow"><MessageCircle size={14} /> QUESTIONS, RATINGS & FEEDBACK</span>
            <h2>We’d love to hear from you.</h2>
            <p>Ask a question or share your experience. Your message and name are public; your email stays private.</p>
          </div>

          <div className="landing-feedback-layout">
            <form className="landing-feedback-form" id="visitor-feedback-form" onSubmit={handleFeedbackSubmit}>
              <div className="landing-feedback-card-heading">
                <span className="landing-feedback-card-icon"><Send size={17} /></span>
                <div><h3>Leave a message</h3><p>Questions and suggestions are welcome.</p></div>
              </div>
              <div className="landing-feedback-fields">
                <label>
                  Name <span aria-hidden="true">*</span>
                  <input name="name" type="text" autoComplete="name" maxLength="80" placeholder="Your name" required />
                </label>
                <label>
                  Email <small>(optional, kept private)</small>
                  <input name="email" type="email" autoComplete="email" maxLength="254" placeholder="you@example.com" />
                </label>
              </div>
              <fieldset className="landing-rating-field">
                <legend>Rate the site <small>(optional)</small></legend>
                <div className="landing-rating-stars" role="group" aria-label="Site rating">
                  {[1, 2, 3, 4, 5].map(value => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={rating === value}
                      aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                      onClick={() => setRating(value)}
                    >
                      <Star size={21} fill={value <= rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="landing-feedback-message">
                Message <span aria-hidden="true">*</span>
                <textarea name="message" rows="4" maxLength="1000" placeholder="What would you like to ask or share?" required />
              </label>
              <p className="landing-feedback-privacy">Your name, message, and rating can be seen by other visitors. Email is never displayed.</p>
              <button className="landing-button landing-feedback-submit" type="submit" disabled={isSubmittingFeedback}>
                {isSubmittingFeedback ? 'Sending…' : 'Send message'} <Send size={15} />
              </button>
              {feedbackStatus ? (
                <p className={`landing-feedback-status is-${feedbackStatus.type}`} role={feedbackStatus.type === 'error' ? 'alert' : 'status'}>
                  {feedbackStatus.text}
                </p>
              ) : null}
            </form>

            <div className="landing-feedback-sidebar">
              <div className="landing-feedback-public">
                <div className="landing-feedback-card-heading">
                  <span className="landing-feedback-card-icon landing-feedback-card-icon-violet"><MessageCircle size={17} /></span>
                  <div>
                    <h3>Visitor feedback</h3>
                    <p>
                      {averageRating === null
                        ? 'Be the first to rate the site'
                        : `${averageRating.toFixed(1)} out of 5 from ${ratedFeedback.length} rating${ratedFeedback.length === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  {averageRating !== null ? (
                    <span className="landing-feedback-average" aria-label={`Average rating ${averageRating.toFixed(1)} out of 5`}>
                      <Star size={15} fill="currentColor" /> {averageRating.toFixed(1)}
                    </span>
                  ) : null}
                </div>
                <div className="landing-feedback-list" aria-live="polite">
                  {feedbackLoadError ? <p className="landing-feedback-empty">{feedbackLoadError}</p> : null}
                  {!feedbackLoadError && visitorFeedback.length === 0 ? (
                    <p className="landing-feedback-empty">No messages yet. Your feedback could be the first.</p>
                  ) : null}
                  {visitorFeedback.map(item => (
                    <article className="landing-feedback-item" key={item.id}>
                      <div className="landing-feedback-item-top">
                        <strong>{item.name}</strong>
                        <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString()}</time>
                      </div>
                      {item.rating ? (
                        <div className="landing-feedback-item-rating" aria-label={`${item.rating} out of 5 stars`}>
                          {Array.from({ length: 5 }, (_, index) => (
                            <Star key={index} size={12} fill={index < item.rating ? 'currentColor' : 'none'} />
                          ))}
                        </div>
                      ) : null}
                      <p>{item.message}</p>
                    </article>
                  ))}
                </div>
              </div>
              <img
                src={messageCenterIllustration}
                alt="Visitor sharing a message from a laptop"
                className="landing-feedback-illustration"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <Link to="/" className="landing-brand" aria-label="EasyInventory home">
            <span className="landing-brand-mark"><Boxes size={19} strokeWidth={2.2} /></span>
            <span>Easy<span>Inventory</span></span>
          </Link>
          <p>Make every item count.</p>
          <div className="landing-footer-links">
            <Link to="/login">Sign in</Link>
            <Link to="/register">Create account</Link>
          </div>
          <span className="landing-copyright">© 2026 EasyInventory</span>
        </div>
      </footer>
      <a className="landing-chat-shortcut" href="#visitor-feedback-form" aria-label="Go to the questions and feedback form" title="Ask a question or leave feedback">
        <MessageCircle size={22} />
      </a>
    </div>
  )
}
