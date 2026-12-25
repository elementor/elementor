import Grid from 'elementor-app/ui/grid/grid';
import Button from '../button';
import SkipButton from '../skip-button';
import BackButton from '../back-button';

export default function FooterButtons( { actionButton, skipButton, className, backButton, pageId, backButtonDisabled } ) {
	let classNames = 'e-onboarding__footer';

	if ( className ) {
		classNames += ' ' + className;
	}

	// The footer row stays identical whether or not Back is shown: the primary action keeps its original position and
	// Skip stays on the right, so the footnote and success notice line up exactly as they do in the existing flow.
	// Back renders as a secondary text link on its own row underneath, shifting nothing.
	return (
		<>
			<Grid container alignItems="center" justify="space-between" className={ classNames }>
				{ actionButton && <Button buttonSettings={ actionButton } type="action" /> }
				{ skipButton && <SkipButton button={ skipButton } /> }
			</Grid>
			{ backButton && (
				<div className="e-onboarding__footer-back">
					<BackButton pageId={ pageId } disabled={ backButtonDisabled } />
				</div>
			) }
		</>
	);
}

FooterButtons.propTypes = {
	actionButton: PropTypes.object,
	skipButton: PropTypes.object,
	className: PropTypes.string,
	backButton: PropTypes.bool,
	pageId: PropTypes.string,
	backButtonDisabled: PropTypes.bool,
};
