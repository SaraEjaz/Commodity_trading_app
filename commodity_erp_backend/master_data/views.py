from rest_framework import viewsets
from master_data.models import Party, Commodity
from meals_trading.serializers import PartySerializer, CommoditySerializer
from rest_framework.decorators import action
from rest_framework.response import Response

class PartyViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Party.objects.all()
    serializer_class = PartySerializer

    @action(detail=False, methods=['get'])
    def by_type(self, request):
        party_type = request.query_params.get('type', None)
        if party_type:
            parties = Party.objects.filter(party_type=party_type.upper())
        else:
            parties = self.get_queryset()
        serializer = self.get_serializer(parties, many=True)
        return Response(serializer.data)

class CommodityViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Commodity.objects.all()
    serializer_class = CommoditySerializer
