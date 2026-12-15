import { Box, Container, Typography } from "@mui/material";
import { Theme, useTheme } from "@mui/material/styles";
import { useNavigate } from "react-router-dom";
import PrimaryButton from "../../../components/PrimaryButton";
import {
  MaxWidths,
  Typography as TypographyConstants,
} from "../../../theme/constants";

const useStyles = (theme: Theme) => ({
  section: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    px: {
      xs: "16px",
      sm: "64px",
      md: "120px",
    },
    pt: {
      xs: "50px",
      sm: "0px",
      md: "80px",
    },
    // More room below than above, so the button doesn't crowd the footer's picture.
    pb: {
      xs: "140px",
      sm: "160px",
      md: "240px",
    },
    gap: "44px",
    width: "100%",
    alignSelf: "stretch",
    boxSizing: "border-box",
  },
  buttonsContainer: {
    display: "flex",
    flexDirection: {
      xs: "column",
      md: "row",
    },
    gap: {
      xs: "16px",
      md: "24px",
    },
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
  },
  buttonShared: {
    minHeight: "56px",
    fontSize: "1.25rem",
    boxSizing: "border-box",
    width: {
      xs: "100%",
      sm: "auto",
    },
  },
  primaryButton: {
    padding: "8px 32px",
    color: "white",
    fontWeight: "bold",
    lineHeight: 1.2,
    "& .MuiSvgIcon-root": {
      fontSize: "2.5rem",
      color: theme.palette.secondary.main,
    },
    gap: 4,
    bgcolor: theme.palette.primary.main,
    transition: "all 0.3s ease-in-out",
    "&:hover": {
      transform: "scale(1.05)",
      bgcolor: theme.palette.primary.main,
      "& .MuiSvgIcon-root": {
        color: theme.palette.secondary.main,
      },
    },
  },
  secondaryButton: {
    padding: "8px 32px",
    color: theme.palette.secondary.main,
    fontWeight: "bold",
    lineHeight: 1.2,
    border: `2px solid ${theme.palette.secondary.main}`,
    "& .MuiSvgIcon-root": {
      fontSize: "2.5rem",
      color: theme.palette.primary.main,
    },
    gap: 4,
    transition: "all 0.3s ease-in-out",
    "&:hover": {
      transform: "scale(1.05)",
      bgcolor: "transparent",
      borderColor: theme.palette.primary.main,
      color: theme.palette.primary.main,
      "& .MuiSvgIcon-root": {
        color: theme.palette.primary.main,
      },
    },
  },
});

export function LetsGetInTouchSection() {
  const theme = useTheme();
  const classes = useStyles(theme);
  const navigate = useNavigate();

  return (
    <Container
      sx={{
        ...classes.section,
        maxWidth: MaxWidths.content,
        width: "100%",
        mx: "auto",
      }}
    >
      <Typography
        variant="h1"
        align="center"
        sx={{
          ...TypographyConstants.h1,
        }}
      >
        Let's get in touch
      </Typography>

      <Typography
        variant="body1"
        align="center"
        sx={{
          fontSize: {
            xs: "1.4rem",
            sm: "1.6rem",
            md: "2.2rem",
            lg: "2.4rem",
          },
        }}
      >
        Ready to bring your vision to life? Let's create something amazing
        together.
      </Typography>

      <Box sx={{ ...classes.buttonsContainer }}>
        {/* <Box sx={{ width: { xs: "100%", md: "auto" } }}>
          <Box
            sx={{ width: { xs: "100%", sm: "66%", md: "auto" }, mx: "auto" }}
          >
            <Button
              variant="outlined"
              sx={{
                ...classes.secondaryButton,
                px: { xs: 4, sm: 6, md: 8 },
                width: "100%",
                minHeight: 56,
                height: 56,
                lineHeight: 1,
                fontSize: "1.25rem",
                fontFamily: "Golos Text, sans-serif",
              }}
              endIcon={<EmailIcon />}
            >
              Contact me
            </Button>
          </Box>
        </Box> */}
        <Box sx={{ width: 'auto', mx: 'auto' }}>
          <PrimaryButton
            showArrow
            onClick={() => navigate('/build-your-app')}
            style={{
              minHeight: 56,
              height: 56,
              width: 'auto',
              lineHeight: 1,
              fontSize: "1.25rem",
              fontFamily: "Golos Text, sans-serif",
              paddingLeft: '32px',
              paddingRight: '32px'
            }}
          >
            Start building
          </PrimaryButton>
        </Box>
      </Box>
    </Container>
  );
}
