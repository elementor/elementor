export type ElementsPanelTab = 'elements' | 'my-widgets' | ( string & {} );

const DEFAULT_TAB: ElementsPanelTab = 'elements';

let publishedTab: ElementsPanelTab = DEFAULT_TAB;

let restoreTab: ElementsPanelTab | null = null;

export function publishElementsPanelTab( tab: ElementsPanelTab ) {
	publishedTab = tab;
}

export function getPublishedElementsPanelTab(): ElementsPanelTab {
	return publishedTab;
}

export function setElementsPanelRestoreTab( tab: ElementsPanelTab ) {
	restoreTab = tab;
}

export function clearElementsPanelRestoreTab() {
	restoreTab = null;
}

export function consumeElementsPanelRestoreTab(): ElementsPanelTab | null {
	const tab = restoreTab;

	restoreTab = null;

	return tab;
}
