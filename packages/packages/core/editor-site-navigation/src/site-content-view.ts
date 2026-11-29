import { type ContentPanelSectionId } from './contexts/content-panel-coordinator';

export type SiteContentView = ContentPanelSectionId | null;

let pendingOpenView: SiteContentView | undefined;

let activeViewInMemory: SiteContentView = null;

export function setPendingSiteContentSection( sectionId: ContentPanelSectionId ): void {
	pendingOpenView = sectionId;
}

export function setPendingSiteContentHome(): void {
	pendingOpenView = null;
}

function consumePendingOpen(): SiteContentView | undefined {
	if ( pendingOpenView === undefined ) {
		return undefined;
	}
	const view = pendingOpenView;
	pendingOpenView = undefined;
	activeViewInMemory = view;
	return view;
}

export function getInitialSiteContentView(): SiteContentView {
	const pending = consumePendingOpen();
	if ( pending !== undefined ) {
		return pending;
	}
	activeViewInMemory = null;
	return null;
}

export function notifySiteContentViewChange( view: SiteContentView ): void {
	activeViewInMemory = view;
}

export function getActiveSiteContentView(): SiteContentView {
	return activeViewInMemory;
}

export function resetSiteContentViewStateForTests(): void {
	pendingOpenView = undefined;
	activeViewInMemory = null;
}
