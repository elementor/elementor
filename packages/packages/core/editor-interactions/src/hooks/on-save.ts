import { getV1CurrentDocument } from '@elementor/editor-documents';
import { notify } from '@elementor/editor-notifications';
import { registerDataHook } from '@elementor/editor-v1-adapters';
import { _n, sprintf } from '@wordpress/i18n';

const CODE_EFFECTS_STRIPPED_NOTIFICATION_ID = 'code-effects-stripped-on-save';

type SaveArgs = {
	status?: string;
	document?: { id: number };
};

type SaveResult = {
	data?: {
		code_effects_stripped?: number;
	};
};

export function initWarnOnCodeEffectsStripped() {
	const lastStrippedCounts = new Map< number, number >();

	registerDataHook< SaveArgs, SaveResult >( 'after', 'document/save/save', ( args, result ) => {
		const currentDocumentId = getV1CurrentDocument().id;
		const savedDocumentId = args.document?.id ?? currentDocumentId;

		if ( savedDocumentId !== currentDocumentId ) {
			return;
		}

		const strippedCount = result?.data?.code_effects_stripped ?? 0;
		// Stripped code stays in the editor model, so every following autosave strips it again.
		const isRepeatedAutosave =
			args.status === 'autosave' && lastStrippedCounts.get( savedDocumentId ) === strippedCount;

		lastStrippedCounts.set( savedDocumentId, strippedCount );

		if ( strippedCount <= 0 || isRepeatedAutosave ) {
			return;
		}

		notify( {
			type: 'warning',
			id: CODE_EFFECTS_STRIPPED_NOTIFICATION_ID,
			message: sprintf(
				/* translators: %d: number of removed code interactions */
				_n(
					'%d code interaction was removed because you do not have permission to save custom code.',
					'%d code interactions were removed because you do not have permission to save custom code.',
					strippedCount,
					'elementor'
				),
				strippedCount
			),
		} );
	} );
}
