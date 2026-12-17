import { createElements, deleteElement, getContainer, type V1ElementData } from '@elementor/editor-elements';
import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';
import { generateUniqueId } from '@elementor/utils';
import { __ } from '@wordpress/i18n';

import { loadComponentsAssets } from '../../../store/actions/load-components-assets';
import { componentsActions } from '../../../store/dispatchers';
import { type OriginalElementData, type OverridableProps } from '../../../types';
import { type ExecutedBy, trackComponentEvent } from '../../../utils/tracking';
import { type ComponentEventData } from '../../components/create-component-form/utils/get-component-event-data';
import { applyOverridablesToElements } from '../../utils/apply-overridables-to-elements';
import { replaceElementWithComponent } from '../../utils/replace-element-with-component';
import { revertAllOverridablesInElementData } from '../../utils/revert-overridable-settings';

type CreateUnpublishedComponentParams = {
	name: string;
	element: V1ElementData;
	eventData: ComponentEventData | null;
	uid?: string | null;
	overridableProps?: OverridableProps;
	executedBy: ExecutedBy;
};

export async function createUnpublishedComponent( {
	name,
	element,
	eventData,
	uid,
	overridableProps,
	executedBy,
}: CreateUnpublishedComponentParams ): Promise< { uid: string; instanceId: string } > {
	const generatedUid = uid ?? generateUniqueId( 'component' );
	const componentBase = { uid: generatedUid, name };
	const elementDataWithOverridablesReverted = revertAllOverridablesInElementData( element );
	const elements = [ elementDataWithOverridablesReverted ];

	if ( overridableProps ) {
		applyOverridablesToElements( elements, overridableProps );
	}

	const container = getContainer( element.id );
	const modelFromContainer = container?.model?.toJSON?.() as V1ElementData | undefined;
	const originalElement: OriginalElementData = {
		model: modelFromContainer ?? element,
		parentId: container?.parent?.id ?? '',
		index: container?.view?._index ?? 0,
	};

	componentsActions.addUnpublished( {
		...componentBase,
		elements,
		overridableProps,
	} );

	componentsActions.addCreatedThisSession( generatedUid );

	const componentInstance = replaceElementWithComponent( element, componentBase );

	trackComponentEvent( {
		action: 'created',
		// TODO: remove `source` in version 4.4.0
		source: executedBy,
		executedBy,
		component_uid: generatedUid,
		component_name: name,
		...eventData,
	} );

	try {
		await runCommand( 'document/save/auto' );
	} catch ( error ) {
		restoreOriginalElement( originalElement, componentInstance.id );

		componentsActions.removeUnpublished( generatedUid );
		componentsActions.removeCreatedThisSession( generatedUid );

		throw error;
	}

	try {
		await loadComponentsAssets( [ componentInstance.model.toJSON() as V1ElementData ] );
	} catch {}

	return { uid: generatedUid, instanceId: componentInstance.id };
}

function restoreOriginalElement( originalElement: OriginalElementData, componentInstanceId: string ): void {
	const componentContainer = getContainer( componentInstanceId );

	if ( componentContainer ) {
		deleteElement( { container: componentContainer, options: { useHistory: false } } );
	}

	const parentContainer = getContainer( originalElement.parentId );

	if ( ! parentContainer ) {
		return;
	}

	const clonedModel = structuredClone( originalElement.model );

	createElements( {
		title: __( 'Restore Element', 'elementor' ),
		elements: [
			{
				container: parentContainer,
				model: clonedModel as Parameters< typeof createElements >[ 0 ][ 'elements' ][ 0 ][ 'model' ],
				options: { at: originalElement.index },
			},
		],
	} );
}
