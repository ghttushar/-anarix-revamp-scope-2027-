import { INotificationItem } from '@legacy/interfaces/notifications/notification.interface';
import { relativeTimeAgo } from '@legacy/utils/relative-time.utils';
import { ArrowRightIcon, CaretDownIcon, XIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { HoldButton } from '@/components/motion/HoldButton';
import { AnxCampaignManager, AnxDashboard, AnxIntegrations, AnxRules, AnxSettings, type AnxIcon } from '@/components/icons';
import { WhatsNewStage } from '@/components/whats-new/WhatsNew';
import { NotificationCategory } from '@legacy/interfaces/notifications/notification.interface';
import { UNFOLD, ui } from '@/lib/motion';
import styles from './notifications.module.scss';

// The same icons as the left navigation: Campaign Manager, Rules, Dashboard (reports), Settings, and Integrations for
// What's new (the announcements are integrations).
const CATEGORY_ICON: Record<NotificationCategory, AnxIcon> = {
  campaign: AnxCampaignManager,
  rule: AnxRules,
  report: AnxDashboard,
  account: AnxSettings,
  whatsnew: AnxIntegrations,
};

interface INotificationRowProps {
  item: INotificationItem;
  now: number;
  /** True for a notification that has just arrived: it slides in and its background fades from a light tint. */
  isNew?: boolean;
  onRead: (id: string) => void;
  /** The X in the top right corner: removes the notification. */
  onDismiss: (id: string) => void;
  onNavigate: (path: string, state?: unknown) => void;
  /** Open state lives in the list, which keeps at most two notifications open. */
  expanded: boolean;
  onToggle: (id: string) => void;
}

export default function NotificationRow({ item, now, isNew, onRead, onDismiss, onNavigate, expanded, onToggle }: INotificationRowProps) {
  const reduceMotion = useReducedMotion();
  const [stageHover, setStageHover] = useState(false);
  // Only notifications with more to say can be opened; the rest show their text as they are. What's new always opens
  // (to its graphic).
  const expandable = Boolean(item.whatsNew || item.details || (item.facts && item.facts.length > 0));
  const Icon = CATEGORY_ICON[item.category];
  const time = relativeTimeAgo(item.createdAt, now);

  const open = () => {
    if (!item.read) onRead(item.id);
    if (expandable) onToggle(item.id);
  };

  const cta = item.cta && (
    <button type="button" className={styles.cta} onClick={() => { onRead(item.id); onNavigate(item.cta!.path, item.whatsNew ? { connect: item.whatsNew } : undefined); }}>
      {item.cta.label}
      <ArrowRightIcon size={14} weight="bold" />
    </button>
  );

  return (
    <motion.li
      className={`${styles.row}${item.read ? '' : ` ${styles.rowUnread}`}${isNew ? ` ${styles.rowNew}` : ''}${expandable && expanded ? ` ${styles.rowExpanded}` : ''}`}
      layout={reduceMotion ? false : 'position'}
      initial={isNew && !reduceMotion ? { opacity: 0, y: -12 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
    >
      {/* One line: the type tile and title, then the time on the right. On hover the time gives way to Remove. */}
      <div className={styles.rowHead}>
        <button
          type="button"
          className={styles.rowMain}
          onClick={open}
          aria-expanded={expandable ? expanded : undefined}
        >
          <span className={styles.iconTile} aria-hidden>
            <Icon size={17} />
          </span>
          <span className={styles.text}>
            <span className={`${styles.title}${item.read ? '' : ` ${styles.titleUnread}`}`}>
              {item.read ? null : <span className={styles.srOnly}>Unread. </span>}
              {item.title}
            </span>
          </span>
        </button>

        <div className={styles.rowSide}>
          {expandable ? (
            <button
              type="button"
              className={styles.meta}
              onClick={open}
              aria-expanded={expanded}
              aria-label={`${time}. ${expanded ? 'Show less' : 'Show more'}`}
              tabIndex={-1}
            >
              {time}
              <span className={`${styles.chevron}${expanded ? ` ${styles.chevronOpen}` : ''}`} aria-hidden>
                <CaretDownIcon size={11} weight="bold" />
              </span>
            </button>
          ) : (
            <span className={styles.meta}>{time}</span>
          )}
        </div>

        <div className={styles.rowActions}>
          <HoldButton variant="icon" className="h-6 w-6" hint="Hold to remove" onConfirm={() => onDismiss(item.id)} aria-label={`Hold to remove notification: ${item.title}`}>
            <XIcon size={14} weight="bold" />
          </HoldButton>
        </div>
      </div>

      {/* A notification that does not open has its action right under the title. */}
      {!expandable && cta ? <div className={styles.rowCta}>{cta}</div> : null}

      <AnimatePresence initial={false}>
        {expandable && expanded && (
          <motion.div
            className={styles.expand}
            initial={reduceMotion ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={ui(reduceMotion ? 0 : UNFOLD)}
          >
            <div className={styles.expandInner}>
              {item.whatsNew ? (
                <div className={styles.whatsNewStage} onMouseEnter={() => setStageHover(true)} onMouseLeave={() => setStageHover(false)}>
                  <WhatsNewStage item={item.whatsNew} hover={stageHover} />
                </div>
              ) : null}
              {/* The subtext shows only when the notification is opened; folded up it is just the title. */}
              <p className={styles.details}>{item.preview}</p>
              {item.details ? <p className={styles.details}>{item.details}</p> : null}
              {item.facts && item.facts.length > 0 ? (
                <dl className={styles.facts}>
                  {item.facts.map((fact) => (
                    <div key={fact.label} className={styles.fact}>
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {cta}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
