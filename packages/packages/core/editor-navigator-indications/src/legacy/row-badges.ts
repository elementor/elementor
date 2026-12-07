import { type LegacyModel, type LegacyView, type NavigatorBadge } from './types';

const ITEM_SELECTOR = ':scope > .elementor-navigator__item';
export const BADGES_CLASS = 'elementor-navigator__element__structure-indications';
const BADGE_CLASS = 'elementor-navigator__element__structure-indication';

type BadgeHost = HTMLElement & { __structureBadgesSignature?: string };

const getSignature = ( isLocked: boolean, badges: NavigatorBadge[] ) =>
	JSON.stringify( [
		isLocked,
		badges.map( ( { id, icon, label, title, countLabel } ) => [ id, icon, label, title, countLabel ] ),
	] );

function createBadge( badge: NavigatorBadge, model: LegacyModel, isLocked: boolean ) {
	const button = document.createElement( 'button' );

	button.type = 'button';
	button.className = `${ BADGE_CLASS } ${ BADGE_CLASS }--${ badge.id }`;
	button.title = badge.title ?? badge.label;
	button.disabled = isLocked;
	button.setAttribute( 'aria-label', badge.label );

	if ( badge.countLabel ) {
		const count = document.createElement( 'span' );

		count.setAttribute( 'aria-hidden', 'true' );
		count.textContent = badge.countLabel;
		button.append( count );
	}

	const icon = document.createElement( 'i' );

	icon.className = badge.icon;
	icon.setAttribute( 'aria-hidden', 'true' );
	button.append( icon );

	button.addEventListener( 'click', ( event ) => {
		// The row itself selects on click; the badge opens a specific part of the panel instead.
		event.stopPropagation();
		badge.onClick( model );
	} );

	return button;
}

// Adds the badges to a Structure row, next to its title. Rows whose badges didn't change are left alone.
export function renderRowBadges( view: LegacyView, getBadges: ( model: LegacyModel ) => NavigatorBadge[] ) {
	const item = view.el.querySelector< HTMLElement >( ITEM_SELECTOR );

	// The root view and empty views have no row.
	if ( ! item || ! view.model.get( 'elType' ) ) {
		return;
	}

	const isLocked = 'true' === item.dataset.locked;
	const badges = getBadges( view.model );
	const signature = getSignature( isLocked, badges );
	const existing = item.querySelector< BadgeHost >( `:scope > .${ BADGES_CLASS }` );

	if ( ! badges.length ) {
		existing?.remove();

		return;
	}

	if ( existing?.__structureBadgesSignature === signature ) {
		return;
	}

	const host: BadgeHost = existing ?? document.createElement( 'div' );

	host.className = BADGES_CLASS;
	host.__structureBadgesSignature = signature;
	host.replaceChildren( ...badges.map( ( badge ) => createBadge( badge, view.model, isLocked ) ) );

	if ( existing ) {
		return;
	}

	const toggle = item.querySelector( ':scope > .elementor-navigator__element__toggle' );

	if ( toggle ) {
		toggle.before( host );
	} else {
		item.append( host );
	}
}
