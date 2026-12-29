import {
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	Stack,
	Typography,
} from '@elementor/ui';
import { AlertTriangleFilledIcon } from '@elementor/icons';
import { __ } from '@wordpress/i18n';
import PropTypes from 'prop-types';

export function CodeEffectsDialog( { open, canAuthor, onCancel, onImportWithoutCode, onImportWithCode } ) {
	const message = canAuthor
		? __( 'This file contains interactions that run custom code. Import it only if you trust the source.', 'elementor' )
		: __( 'This file contains interactions that run custom code. Your user cannot save custom code on this site (the unfiltered_html capability is missing), so it will be left out. To import it, check that DISALLOW_UNFILTERED_HTML is not set in wp-config.php, or ask the network super admin.', 'elementor' );

	return (
		<Dialog open={ open } onClose={ onCancel } maxWidth="xs" fullWidth>
			<DialogContent sx={ { pt: 2, pb: 1.5 } }>
				<Stack spacing={ 1.5 }>
					<Stack direction="row" spacing={ 1.5 } alignItems="flex-start">
						<AlertTriangleFilledIcon sx={ { color: 'warning.dark', fontSize: 24, flexShrink: 0 } } />
						<Typography variant="subtitle1" sx={ { fontWeight: 500 } }>
							{ __( 'This file contains custom code', 'elementor' ) }
						</Typography>
					</Stack>
					<Typography variant="body2" color="text.secondary">
						{ message }
					</Typography>
				</Stack>
			</DialogContent>
			<DialogActions sx={ { px: 3, pb: 2 } }>
				<Button onClick={ onCancel } color="secondary" variant="text">
					{ __( 'Cancel', 'elementor' ) }
				</Button>
				<Button onClick={ onImportWithoutCode } color="secondary" variant={ canAuthor ? 'outlined' : 'contained' }>
					{ __( 'Import without code', 'elementor' ) }
				</Button>
				{ canAuthor && (
					<Button onClick={ onImportWithCode } variant="contained">
						{ __( 'Import with code', 'elementor' ) }
					</Button>
				) }
			</DialogActions>
		</Dialog>
	);
}

CodeEffectsDialog.propTypes = {
	open: PropTypes.bool.isRequired,
	canAuthor: PropTypes.bool.isRequired,
	onCancel: PropTypes.func.isRequired,
	onImportWithoutCode: PropTypes.func.isRequired,
	onImportWithCode: PropTypes.func.isRequired,
};
