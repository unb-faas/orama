import { merge } from 'lodash';
import ReactApexChart from 'react-apexcharts';
import { useTheme } from '@mui/material/styles';
import { Box, Typography } from '@mui/material';
import { BaseOptionChart } from '../../../components/charts';

const FractionsChart = ({ data }) => {
  const theme = useTheme();
  const baseOptions = BaseOptionChart();

  const fractions = data?.plan?.fractions;
  const series = fractions
    ? [
        Number(fractions.a) || 0,
        Number(fractions.b) || 0,
        Number(fractions.ab) || 0,
        Number(fractions.error) || 0
      ]
    : [];

  const total = series.reduce((acc, v) => acc + v, 0);

  const chartOptions = merge({}, baseOptions, {
    colors: [
      theme.palette.primary.main,
      theme.palette.info.main,
      theme.palette.warning.main,
      theme.palette.error.main
    ],
    chart: {
      toolbar: {
        show: true,
        tools: {
          download: true
        }
      }
    },
    labels: ['Provider', 'Concurrence', 'Provider x Concurrence', 'Error'],
    stroke: { colors: [theme.palette.background.paper], width: 2 },
    legend: {
      show: true,
      floating: false,
      position: 'bottom',
      horizontalAlign: 'center'
    },
    dataLabels: {
      enabled: true,
      dropShadow: { enabled: false },
      formatter: (val) => `${Number(val).toFixed(1)}%`
    },
    tooltip: {
      fillSeriesColor: false,
      y: {
        formatter: (val) => `${Number(val).toFixed(2)}%`
      }
    },
    plotOptions: {
      pie: {
        donut: {
          labels: {
            show: false
          }
        }
      }
    }
  });

  if (!fractions || total <= 0) {
    return (
      <Box py={4} textAlign="center">
        <Typography variant="body2" color="text.secondary">
          No fraction data available to display.
        </Typography>
      </Box>
    );
  }

  return (
    <Box dir="ltr" sx={{ width: '100%', maxWidth: 460, mx: 'auto' }}>
      <ReactApexChart
        key={series.join('-')}
        type="pie"
        series={series}
        options={chartOptions}
        height={320}
      />
    </Box>
  );
};

export default FractionsChart;
