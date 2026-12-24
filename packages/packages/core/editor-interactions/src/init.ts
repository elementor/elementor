import { getMCPByDomain } from '@elementor/editor-mcp';

import { initPasteInteractionsCommand } from './commands/paste-interactions';
import { Direction } from './components/controls/direction';
import { Easing } from './components/controls/easing';
import { Effect } from './components/controls/effect';
import { EffectType } from './components/controls/effect-type';
import { Repeat } from './components/controls/repeat';
import { Replay } from './components/controls/replay';
import { Trigger } from './components/controls/trigger';
import { initWarnOnDeleteEventEmitters } from './hooks/on-delete';
import { initCleanInteractionIdsOnDuplicate } from './hooks/on-duplicate';
import { initWarnOnCodeEffectsStripped } from './hooks/on-save';
import { registerInteractionsControl } from './interactions-controls-registry';
import { interactionsRepository } from './interactions-repository';
import {
	EDITOR_INTERACTIONS_MCP_DESCRIPTION,
	EDITOR_INTERACTIONS_MCP_SHORT_DESCRIPTION,
	initMcpInteractions,
} from './mcp';
import { documentElementsInteractionsProvider } from './providers/document-elements-interactions-provider';

export function init() {
	try {
		interactionsRepository.register( documentElementsInteractionsProvider );

		initCleanInteractionIdsOnDuplicate();
		initPasteInteractionsCommand();
		initWarnOnCodeEffectsStripped();
		initWarnOnDeleteEventEmitters();

		registerInteractionsControl( {
			type: 'trigger',
			component: Trigger,
			options: [ 'load', 'scrollIn' ],
		} );

		registerInteractionsControl( {
			type: 'easing',
			component: Easing,
			options: [ 'easeIn' ],
		} );

		registerInteractionsControl( {
			type: 'replay',
			component: Replay,
			options: [ 'no' ],
		} );

		registerInteractionsControl( {
			type: 'effectType',
			component: EffectType,
			options: [ 'in', 'out' ],
		} );

		registerInteractionsControl( {
			type: 'direction',
			component: Direction,
			options: [ 'top', 'bottom', 'left', 'right' ],
		} );

		registerInteractionsControl( {
			type: 'effect',
			component: Effect,
			options: [ 'fade', 'slide', 'scale' ],
		} );

		registerInteractionsControl( {
			type: 'repeat',
			component: Repeat,
		} );

		initMcpInteractions(
			getMCPByDomain( 'interactions', {
				docs: EDITOR_INTERACTIONS_MCP_DESCRIPTION,
				instructions: EDITOR_INTERACTIONS_MCP_SHORT_DESCRIPTION,
			} )
		);
	} catch ( error ) {
		throw error;
	}
}
