import * as React from 'react';
import { type ElementID, type V1Element } from '@elementor/editor-elements';
import { StructureIcon } from '@elementor/icons';
import { IconButton, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type LockToggleSource } from './track-lock-change';
import { useStructureLock } from './use-structure-lock';

type Props = {
	elementId: ElementID;
	source: LockToggleSource;
	canToggle?: boolean;
	model?: V1Element[ 'model' ];
};

export function StructureLockToggle( { elementId, source, canToggle = true, model }: Props ) {
	const { locked, toggle } = useStructureLock( elementId, model );
	const label = locked
		? __( 'Unlock to edit widget elements', 'elementor' )
		: __( 'Lock to hide widget elements', 'elementor' );

	const button = (
		<IconButton
			size="tiny"
			aria-label={ canToggle ? label : __( 'Structure locked', 'elementor' ) }
			aria-pressed={ ! locked }
			data-locked={ locked }
			disabled={ ! canToggle }
			sx={ { borderRadius: 1, ...( locked && { backgroundColor: 'action.selected' } ) } }
			onClick={ ( event: React.MouseEvent ) => {
				event.stopPropagation();
				toggle( source );
			} }
		>
			<StructureIcon fontSize="tiny" />
		</IconButton>
	);

	if ( ! canToggle ) {
		return button;
	}

	return <Tooltip title={ label }>{ button }</Tooltip>;
}
