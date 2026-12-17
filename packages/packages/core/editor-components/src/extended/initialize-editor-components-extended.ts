import { injectIntoLogic, injectIntoTop } from '@elementor/editor';
import { registerControlReplacement } from '@elementor/editor-controls';
import { getV1CurrentDocument } from '@elementor/editor-documents';
import {
	FIELD_TYPE,
	injectIntoPanelHeaderTop,
	registerEditingPanelReplacement,
	registerFieldIndicator,
} from '@elementor/editor-editing-panel';
import { registerTab } from '@elementor/editor-elements-panel';
import { getMCPByDomain } from '@elementor/editor-mcp';
import { __registerPanel as registerPanel } from '@elementor/editor-panels';
import { registerDataHook } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { componentOverridablePropTypeUtil } from '../prop-types/component-overridable-prop-type';
import { type ExtendedWindow } from '../types';
import { ComponentPanelHeader } from './components/component-panel-header/component-panel-header';
import { panel as componentPropertiesPanel } from './components/component-properties-panel/component-properties-panel';
import { ExtendedComponents } from './components/components-tab/components';
import { ExtendedInstanceEditingPanel } from './components/instance-editing-panel/instance-editing-panel';
import { OverridablePropControl } from './components/overridable-props/overridable-prop-control';
import { SafeOverridablePropIndicator } from './components/overridable-props/overridable-prop-indicator';
import { COMPONENT_DOCUMENT_TYPE, COMPONENTS_MCP_INSTRUCTIONS, OVERRIDABLE_PROP_REPLACEMENT_ID } from './consts';
import { ComponentPropertiesPanelInjection, LogicInjections, TopInjections } from './feature-guarded-injections';
import { initMcp } from './mcp';
import { initCreateComponentShortcut } from './shortcuts/create-component-shortcut';
import { beforeSave } from './sync/before-save';
import { initHandleComponentEditModeContainer } from './sync/handle-component-edit-mode-container';
import { initNonAtomicNestingPrevention } from './sync/prevent-non-atomic-nesting';
import { initRevertOverridablesOnCopyOrDuplicate } from './sync/revert-overridables-on-copy-or-duplicate';
import { TrackInstanceAdded } from './utils/track-instance-added';

const PRIORITY = 1;

export function initEditorComponentsExtended() {
	registerEditingPanelReplacement( {
		id: 'extended-component-instance-edit-panel',
		priority: PRIORITY,
		condition: ( _, elementType ) => elementType.key === 'e-component',
		component: ExtendedInstanceEditingPanel,
	} );

	registerTab( {
		id: 'components',
		label: __( 'Components', 'elementor' ),
		component: ExtendedComponents,
		priority: PRIORITY,
	} );

	registerDataHook( 'dependency', 'editor/documents/close', ( args ) => {
		const document = getV1CurrentDocument();
		if ( document.config.type === COMPONENT_DOCUMENT_TYPE ) {
			args.mode = 'autosave';
		}
		return true;
	} );

	( window as unknown as ExtendedWindow ).elementorCommon.__beforeSave = beforeSave;

	injectIntoPanelHeaderTop( {
		id: 'component-panel-header',
		component: ComponentPanelHeader,
		options: { overwrite: true },
	} );

	registerFieldIndicator( {
		fieldType: FIELD_TYPE.SETTINGS,
		id: 'component-overridable-prop',
		priority: 1,
		indicator: SafeOverridablePropIndicator,
	} );

	registerControlReplacement( {
		id: OVERRIDABLE_PROP_REPLACEMENT_ID,
		component: OverridablePropControl,
		condition: ( { value } ) => componentOverridablePropTypeUtil.isValid( value ),
	} );

	initNonAtomicNestingPrevention();

	initHandleComponentEditModeContainer();

	initRevertOverridablesOnCopyOrDuplicate();

	initCreateComponentShortcut();

	initMcp( getMCPByDomain( 'components', { instructions: COMPONENTS_MCP_INSTRUCTIONS } ) );
}

export function initComponentLocations() {
	injectIntoTop( {
		id: 'component-popups',
		component: TopInjections,
		options: { overwrite: true },
	} );

	registerPanel( {
		id: componentPropertiesPanel.id,
		component: ComponentPropertiesPanelInjection,
	} );

	injectIntoLogic( {
		id: 'components-logic-effects',
		component: LogicInjections,
		options: { overwrite: true },
	} );

	injectIntoLogic( {
		id: 'components-track-instance-added',
		component: TrackInstanceAdded,
	} );
}
